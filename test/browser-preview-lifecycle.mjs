import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, existsSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root=resolve(process.env.PREVIEW_SOURCE??process.cwd());
const output=resolve(process.env.PREVIEW_EVIDENCE??'preview-lifecycle-evidence');
await mkdir(output);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const require=createRequire(resolve(root,'package.json'));
const {createServer}=await import(pathToFileURL(require.resolve('vite')).href);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const paths=['src/main.ts','src/preview-lifecycle.ts','src/shortcut-input.ts','src/render.ts','test/browser-preview-lifecycle.mjs',
    'node_modules/framework7/components/app/app-class.js','node_modules/@plist/parse/lib/esm/index.js'];
const hashes=()=>Object.fromEntries(paths.map(path=>[path,existsSync(resolve(root,path))?sha(readFileSync(resolve(root,path))):null]));
const result={schema:'preview-lifecycle-browser/1',startedUTC:new Date().toISOString(),
    sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
    testSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),inputsBefore:hashes(),cases:[],pageErrors:[],requests:[],status:'INCOMPLETE'};
const pending=new Map(),arrivals=new Map();
const cacheDir=await mkdtemp(resolve(tmpdir(),'preview-lifecycle-'));
const server=await createServer({root,cacheDir,optimizeDeps:{entries:['src/main.ts']},configFile:false,logLevel:'error',resolve:{alias:{'~':resolve(root,'src')}},
    plugins:[{name:'lifecycle-http',configureServer(server){server.middlewares.use((req,res,next)=>{
        if(req.url==='/__lifecycle_host'){
            res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
            res.end('<!doctype html><html><body><div id="preview-a" class="shared-target"></div><div id="preview-b"></div></body></html>');return;
        }
        if(!req.url.startsWith('/__lifecycle_pending/'))return next();
        pending.set(req.url,res);result.requests.push({path:req.url,event:'received'});arrivals.get(req.url)?.();
    });}}],server:{host:'127.0.0.1',port:0,fs:{allow:[root,realpathSync(resolve(root,'node_modules')),cacheDir]}}});
const waitRequest=path=>new Promise((resolve,reject)=>{
    if(pending.has(path))return resolve();
    const timer=setTimeout(()=>reject(new Error('Missing real HTTP request: '+path)),4000);
    arrivals.set(path,()=>{clearTimeout(timer);resolve();});
});
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const workflow=(name,count=1)=>({WFWorkflowName:name,Opaque:{zero:0,enabled:false,label:'עברית 😀'},
    WFWorkflowActions:Array.from({length:count},(_,i)=>({WFWorkflowActionIdentifier:'is.workflow.actions.nothing',
        WFWorkflowActionParameters:{UUID:'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0')}}))});
const create=(page,data,key='a',selector='#preview-a',extra={})=>page.evaluate(({data,key,selector,extra})=>{
    window.previews[key]=new window.ShortcutPreview({selector,data,header:true,meta:true,variables:true,
        framework7:window.previews.a?.framework7,...extra});
},{data,key,selector,extra});
const snapshot=(page,selector='#preview-a')=>page.evaluate(selector=>{
    const element=document.querySelector(selector);return {title:element.querySelector('.sp-header-title')?.textContent,
        indices:[...element.querySelectorAll('.card[data-action-index]')].map(el=>+el.dataset.actionIndex)};
},selector);
const assertView=(value,data)=>{assert.equal(value.title,data.WFWorkflowName);assert.deepEqual(value.indices,data.WFWorkflowActions.map((_,i)=>i));};
const request=async(page,path,key='a')=>{
    assert.equal(await page.evaluate(({path,key})=>typeof window.previews[key].loadURL(path),{path,key}),'undefined');
    await waitRequest(path);
};
const release=async(page,path,data,status=200)=>{
    const observed=page.waitForResponse(response=>new URL(response.url()).pathname===path,{timeout:4000});
    const response=pending.get(path),body=typeof data==='string'?data:JSON.stringify(data);
    response.writeHead(status,{'Content-Type':'application/json'});response.end(body);pending.delete(path);
    result.requests.push({path,event:'completed',status,bodySHA256:sha(body)});
    await(await observed).finished();await settle(page);
};
const cases=[
    ['lifecycle/new-owner-suppresses-old-url-through-selector-alias',async(page,record)=>{
        const initial=workflow('Initial owner'),latest=workflow('New owner עברית 😀',3);
        await create(page,initial);const path='/__lifecycle_pending/alias';await request(page,path);
        await create(page,latest,'new','.shared-target');await release(page,path,workflow('Old URL must not overwrite',2));
        record.view=await snapshot(page);assertView(record.view,latest);
        record.data=await page.evaluate(()=>({old:window.previews.a.data.WFWorkflowName,current:window.previews.new.data.WFWorkflowName}));
        assert.deepEqual(record.data,{old:initial.WFWorkflowName,current:latest.WFWorkflowName});assert.deepEqual(record.previewErrors,[]);
    }],
    ['lifecycle/native-file-takeover-resolves-false',async(page,record)=>{
        await create(page,workflow('Initial'));const latest=workflow('New mount wins File',2);
        record.accepted=await page.evaluate(async latest=>{
            const old=window.previews.a.loadFile(new File(['{"WFWorkflowName":"Old file","WFWorkflowActions":[]}'],'old.json'));
            window.previews.new=new window.ShortcutPreview({selector:'.shared-target',data:latest,framework7:window.previews.a.framework7});
            return await old;
        },latest);
        assert.equal(record.accepted,false);assertView(await snapshot(page),latest);assert.deepEqual(record.previewErrors,[]);
    }],
    ['lifecycle/replaced-dom-node-is-not-old-request-target',async(page,record)=>{
        const initial=workflow('Old Element'),latest=workflow('Replacement Element',3);await create(page,initial);
        const path='/__lifecycle_pending/replaced';await request(page,path);
        await page.evaluate(()=>{window.detached=document.getElementById('preview-a');const replacement=document.createElement('div');
            replacement.id='preview-a';replacement.className='shared-target';window.detached.replaceWith(replacement);});
        await create(page,latest,'new');await release(page,path,workflow('Old detached request'));
        record.view=await snapshot(page);assertView(record.view,latest);
        record.old=await page.evaluate(()=>({connected:window.detached.isConnected,name:window.previews.a.data.WFWorkflowName,
            title:window.detached.querySelector('.sp-header-title').textContent}));
        assert.deepEqual(record.old,{connected:false,name:initial.WFWorkflowName,title:initial.WFWorkflowName});
    }],
    ['lifecycle/destroy-cancels-url-and-removes-only-owned-nodes',async(page,record)=>{
        const initial=workflow('To destroy',2);await create(page,initial);const path='/__lifecycle_pending/destroy';await request(page,path);
        record.destroy=await page.evaluate(()=>{
            const p=window.previews.a;window.prior=p.data;const aside=document.createElement('aside');aside.id='host-owned';aside.textContent='Host content';
            document.getElementById('preview-a').append(aside);
            return {first:typeof p.destroy(),second:typeof p.destroy(),hostRetained:document.getElementById('host-owned')===aside,
                previewNodes:document.querySelectorAll('#preview-a .sp-container, #preview-a .sp-header').length,sameData:p.data===window.prior};
        });
        assert.deepEqual(record.destroy,{first:'undefined',second:'undefined',hostRetained:true,previewNodes:0,sameData:true});
        await release(page,path,workflow('Too late'));
        assert.equal(await page.locator('#preview-a').textContent(),'Host content');assert.deepEqual(record.previewErrors,[]);
    }],
    ['lifecycle/destroying-superseded-owner-cannot-clear-current-view',async(page,record)=>{
        await create(page,workflow('Older'));const latest=workflow('Current owner',3);await create(page,latest,'new','.shared-target');
        record.unchanged=await page.evaluate(()=>{
            const p=window.previews.new,html=document.getElementById('preview-a').innerHTML,data=p.data;
            window.previews.a.destroy();window.previews.a.destroy();
            return html===document.getElementById('preview-a').innerHTML&&p.data===data;
        });
        assert.equal(record.unchanged,true);assertView(await snapshot(page),latest);
        const next=workflow('Current owner remains usable',2);await page.evaluate(data=>window.previews.new.load(data),next);
        assertView(await snapshot(page),next);
    }],
    ['lifecycle/cancel-keeps-document-and-allows-later-load',async(page,record)=>{
        const initial=workflow('Retained document',2);await create(page,initial);const path='/__lifecycle_pending/cancel';await request(page,path);
        record.cancel=await page.evaluate(()=>{
            const p=window.previews.a,data=p.data,html=document.getElementById('preview-a').innerHTML;
            return {returnType:typeof p.cancelLoad(),sameData:p.data===data,sameDOM:document.getElementById('preview-a').innerHTML===html};
        });
        assert.deepEqual(record.cancel,{returnType:'undefined',sameData:true,sameDOM:true});
        await release(page,path,'Superseded failure',503);assertView(await snapshot(page),initial);assert.deepEqual(record.previewErrors,[]);
        const next=workflow('After cancel עברית',3);await page.evaluate(data=>window.previews.a.load(data),next);assertView(await snapshot(page),next);
    }],
    ['lifecycle/cancel-native-file-and-preserve-current-error-contract',async(page,record)=>{
        const initial=workflow('File cancel control',2);await create(page,initial);
        record.result=await page.evaluate(async()=>{
            const p=window.previews.a,data=p.data,html=document.getElementById('preview-a').innerHTML;
            const pending=p.loadFile(new Blob(['{"WFWorkflowName":"Canceled file","WFWorkflowActions":[]}']));
            p.cancelLoad();const accepted=await pending;let error;
            // Explicit synthetic read failure; successful file reads remain native.
            class UnreadableBlob extends Blob{async arrayBuffer(){throw new Error('Synthetic read failure');}}
            try{await p.loadFile(new UnreadableBlob());}catch(reason){error=reason.message;}
            const oldError=p.loadFile(new UnreadableBlob());p.cancelLoad();
            return {accepted,error,staleError:await oldError,sameData:p.data===data,sameDOM:document.getElementById('preview-a').innerHTML===html};
        });
        assert.deepEqual(record.result,{accepted:false,error:'Synthetic read failure',staleError:false,sameData:true,sameDOM:true});
        assertView(await snapshot(page),initial);assert.deepEqual(record.previewErrors,[]);
    }],
    ['lifecycle/terminal-explicit-calls-reject-without-new-requests',async(page,record)=>{
        await create(page,workflow('Old'));const latest=workflow('New',2);await create(page,latest,'new');
        record.rejected=await page.evaluate(async()=>{
            const inspect=async(p,label)=>{
                const results=[];
                for(const [name,operation]of [
                    ['load',()=>p.load({WFWorkflowActions:[]})],
                    ['preview',()=>p.preview()],
                    ['loadURL',()=>p.loadURL('/__lifecycle_pending/must-not-start-'+label)],
                    ['loadFile',()=>p.loadFile(new Blob(['{}']))],
                ]){
                    let error;try{await operation();}catch(reason){error=reason.message;}
                    results.push({name,error});
                }
                return results;
            };
            const older=await inspect(window.previews.a,'superseded');
            window.previews.new.destroy();const destroyed=await inspect(window.previews.new,'destroyed');
            return {older,destroyed,cancelAfterDestroy:typeof window.previews.new.cancelLoad()};
        });
        for(const group of [record.rejected.older,record.rejected.destroyed])
            for(const item of group){assert.ok(item.error);assert.match(item.error,/destroyed|superseded|owns|active/i);}
        assert.equal(record.rejected.cancelAfterDestroy,'undefined');
        await settle(page);assert.ok(!result.requests.some(item=>item.path.includes('must-not-start')));
    }],
    ['lifecycle/invalid-constructor-does-not-steal-valid-owner',async(page,record)=>{
        const latest=workflow('Still the valid owner',3);await create(page,workflow('Prior valid view'));const path='/__lifecycle_pending/invalid-constructor';await request(page,path);
        record.errors=await page.evaluate(()=>{
            const p=window.previews.a,html=document.getElementById('preview-a').innerHTML;
            const attempts=[{data:'{"WFWorkflowActions":"bad"}'},{data:42},{}];
            return attempts.map(options=>{
                let error;try{new window.ShortcutPreview({selector:'.shared-target',framework7:p.framework7,...options});}catch(reason){error=reason.message;}
                return {error,sameDOM:document.getElementById('preview-a').innerHTML===html};
            });
        });
        for(const value of record.errors){assert.ok(value.error);assert.equal(value.sameDOM,true);}
        await release(page,path,latest);assertView(await snapshot(page),latest);assert.deepEqual(record.previewErrors,[]);
    }],
    ['lifecycle/reuses-actual-framework-for-default-mount-and-remount',async(page,record)=>{
        await create(page,workflow('First'));
        record.framework=await page.evaluate(()=>{
            const app=window.previews.a.framework7,style=app.colorsStyleEl;
            window.previews.b=new window.ShortcutPreview({selector:'#preview-b',data:{WFWorkflowName:'Second',WFWorkflowActions:[]}});
            const secondSame=window.previews.b.framework7===app;
            window.previews.a.destroy();
            window.previews.new=new window.ShortcutPreview({selector:'#preview-a',data:{WFWorkflowName:'Remounted',WFWorkflowActions:[]}});
            window.previews.b.destroy();
            return {secondSame,remountSame:window.previews.new.framework7===app,initialized:app.initialized,
                styleConnected:style.isConnected,sameStyle:app.colorsStyleEl===style,
                rootSame:app.el===document.body};
        });
        assert.deepEqual(record.framework,{secondSame:true,remountSame:true,initialized:true,styleConnected:true,sameStyle:true,rootSame:true});
        assertView(await snapshot(page),{WFWorkflowName:'Remounted',WFWorkflowActions:[]});
    }],
    ['lifecycle/distinct-elements-keep-independent-ownership-and-cancel',async(page,record)=>{
        const first=workflow('A retained',2),second=workflow('B updated',3);await create(page,first);await create(page,workflow('B initial'),'b','#preview-b');
        const a='/__lifecycle_pending/separate-a',b='/__lifecycle_pending/separate-b';await request(page,a);await request(page,b,'b');
        await page.evaluate(()=>window.previews.a.cancelLoad());
        await release(page,b,second);await release(page,a,workflow('A stale'));
        record.a=await snapshot(page);record.b=await snapshot(page,'#preview-b');assertView(record.a,first);assertView(record.b,second);
    }],
    ['lifecycle/host-replacement-content-is-not-owned-by-preview',async(page,record)=>{
        await create(page,workflow('Previously rendered'));
        record.preserved=await page.evaluate(()=>{
            const root=document.getElementById('preview-a'),content=document.createElement('section');
            content.textContent='Replacement host content עברית';root.replaceChildren(content);
            window.previews.a.destroy();return root.childNodes.length===1&&root.firstChild===content;
        });
        assert.equal(record.preserved,true);
    }],
    ['lifecycle/url-constructor-claims-target-before-response',async(page,record)=>{
        const initial=workflow('Previous valid display',2),latest=workflow('New URL owner',3);await create(page,initial);
        const old='/__lifecycle_pending/pending-old',next='/__lifecycle_pending/pending-new';await request(page,old);
        await create(page,undefined,'new','.shared-target',{url:next});await waitRequest(next);
        await release(page,old,workflow('Old instance must remain stale'));
        record.pending=await snapshot(page);assertView(record.pending,initial);
        await release(page,next,latest);record.final=await snapshot(page);assertView(record.final,latest);assert.deepEqual(record.previewErrors,[]);
    }],
];
const selected=process.env.PREVIEW_CASE_FILTER?cases.filter(([id])=>process.env.PREVIEW_CASE_FILTER.split(',').some(prefix=>id.startsWith(prefix))):cases;
if(!selected.length)throw new Error('No selected cases');
let browser;
try{
    await server.listen();browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});result.browserVersion=browser.version();
    for(const[id,exercise]of selected){
        const record={id,status:'INCOMPLETE',previewErrors:[]},page=await browser.newPage();page.setDefaultTimeout(2000);
        page.on('pageerror',error=>result.pageErrors.push({id,message:error.message}));
        page.on('console',message=>{if(message.type()==='error'&&message.text().startsWith('[preview-shortcut]'))record.previewErrors.push(message.text());});
        try{
            await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__lifecycle_host');
            await page.evaluate(async()=>{window.ShortcutPreview=(await import('/src/main.ts')).ShortcutPreview;window.previews={};});
            await exercise(page,record);record.status='PASS';
        }catch(error){record.status='FAIL';record.error=String(error.stack??error);}
        finally{for(const response of pending.values())response.destroy();pending.clear();arrivals.clear();await page.close();result.cases.push(record);}
    }
    result.status=result.cases.every(c=>c.status==='PASS')&&!result.pageErrors.length?'PASS_ACTUAL_HTTP_AND_RENDERER':'FAIL_ACTUAL_HTTP_AND_RENDERER';
}catch(error){result.status='FAILED_HARNESS';result.error=String(error.stack??error);}
finally{
    if(browser)await browser.close();for(const response of pending.values())response.destroy();await server.close();await rm(cacheDir,{recursive:true,force:true});
    result.inputsAfter=hashes();result.inputsUnchanged=JSON.stringify(result.inputsBefore)===JSON.stringify(result.inputsAfter);
    if(!result.inputsUnchanged)result.status='FAIL_INPUT_MUTATED';
    result.finishedUTC=new Date().toISOString();await writeFile(resolve(output,'result.original.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({status:result.status,inputsUnchanged:result.inputsUnchanged,cases:result.cases.map(c=>({id:c.id,status:c.status,error:c.error?.split('\n')[0]})),pageErrors:result.pageErrors}));
    if(result.status!=='PASS_ACTUAL_HTTP_AND_RENDERER')process.exitCode=1;
}
