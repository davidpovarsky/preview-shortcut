import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, existsSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Real binary/XML fixtures, native fetch/File/Blob, original parser and renderer.
// Only the explicit file-read failure case injects a Blob subclass read failure.
const root=resolve(process.env.PREVIEW_SOURCE??process.cwd());
const output=resolve(process.env.PREVIEW_EVIDENCE??'byte-input-evidence');
await mkdir(output);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const require=createRequire(resolve(root,'package.json'));
const {createServer}=await import(pathToFileURL(require.resolve('vite')).href);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const paths=['src/main.ts','src/shortcut-input.ts','test/browser-byte-input.mjs','test/fixtures/byte-input.binary.plist','test/fixtures/byte-input.xml.plist',
    'node_modules/@plist/parse/lib/esm/index.js'];
const hashes=()=>Object.fromEntries(paths.map(path=>[path,existsSync(resolve(root,path))?sha(readFileSync(resolve(root,path))):null]));
const result={schema:'preview-byte-input-browser/1',startedUTC:new Date().toISOString(),
    sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
    testSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),inputsBefore:hashes(),cases:[],pageErrors:[],requests:[],status:'INCOMPLETE'};
const fixtureFiles={binary:readFileSync(resolve(root,'test/fixtures/byte-input.binary.plist')),
    xml:readFileSync(resolve(root,'test/fixtures/byte-input.xml.plist'))};
const pending=new Map(),arrivals=new Map();
const cacheDir=await mkdtemp(resolve(tmpdir(),'preview-byte-input-'));
const server=await createServer({root,cacheDir,configFile:false,logLevel:'error',resolve:{alias:{'~':resolve(root,'src')}},
    plugins:[{name:'byte-input-test-http',configureServer(server){server.middlewares.use((req,res,next)=>{
        if(req.url==='/__byte_host'){
            res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
            res.end('<!doctype html><html><body><div id="preview-a"></div><div id="preview-b"></div><iframe id="realm" src="about:blank"></iframe></body></html>');return;
        }
        if(req.url.startsWith('/__byte_fixture/')){
            const bytes=fixtureFiles[req.url.split('/').at(-1)];
            if(!bytes){res.writeHead(404);res.end();return;}
            res.writeHead(200,{'Content-Type':'application/octet-stream'});res.end(bytes);return;
        }
        if(!req.url.startsWith('/__byte_pending/'))return next();
        pending.set(req.url,res);result.requests.push({path:req.url,event:'received'});arrivals.get(req.url)?.();
    });}}],server:{host:'127.0.0.1',port:0,fs:{allow:[root,realpathSync(resolve(root,'node_modules')),cacheDir]}}});
const waitRequest=path=>new Promise((resolve,reject)=>{
    if(pending.has(path))return resolve();
    const timer=setTimeout(()=>reject(new Error('Missing real HTTP request: '+path)),4000);
    arrivals.set(path,()=>{clearTimeout(timer);resolve();});
});
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const workflow=(name,count=1)=>({WFWorkflowName:name,WFWorkflowActions:Array.from({length:count},(_,i)=>({
    WFWorkflowActionIdentifier:'is.workflow.actions.nothing',WFWorkflowActionParameters:{UUID:'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0')}}))});
const create=(page,data,key='a')=>page.evaluate(({data,key})=>{
    window.previews[key]=new window.ShortcutPreview({selector:'#preview-'+key,data,meta:true,variables:true,
        framework7:window.previews.a?.framework7});
},{data,key});
const snapshot=(page,key='a')=>page.evaluate(key=>{
    const p=window.previews[key],root=document.querySelector('#preview-'+key);
    return {name:p.data.WFWorkflowName,title:root.querySelector('.sp-header-title')?.textContent,
        indices:[...root.querySelectorAll('.card[data-action-index]')].map(el=>+el.dataset.actionIndex),
        text:p.data.WFWorkflowActions?.[0]?.WFWorkflowActionParameters?.WFTextActionText,
        date:p.data.InputFixtureDate instanceof Date?p.data.InputFixtureDate.toISOString():null,
        bytes:p.data.InputFixtureData instanceof ArrayBuffer?[...new Uint8Array(p.data.InputFixtureData)]:null,
        nested:p.data.InputFixtureNested,
        catalogPreserved:JSON.stringify(window.catalog)===window.catalogBefore};
},key);
const assertFixture=state=>{
    assert.equal(state.name,'קיצור בינרי 😀 e\u0301');assert.equal(state.title,state.name);
    assert.deepEqual(state.indices,[0,1]);
    assert.equal(state.text,'שלום 😀 e\u0301 <b>literal</b>');
    assert.equal(state.date,'2026-12-05T00:00:00.000Z');
    assert.deepEqual(state.bytes,[0,255,128,13,10,195,169]);
    assert.deepEqual(state.nested,{enabled:false,zero:0,label:'עברית 😀',unknown:['opaque',3]});
    assert.equal(state.catalogPreserved,true);
};
const assertDocument=(state,data)=>{assert.equal(state.name,data.WFWorkflowName);assert.equal(state.title,data.WFWorkflowName);
    assert.deepEqual(state.indices,data.WFWorkflowActions.map((_,i)=>i));assert.equal(state.catalogPreserved,true);};
const request=async(page,path,key='a')=>{
    assert.equal(await page.evaluate(({path,key})=>typeof window.previews[key].loadURL(path),{path,key}),'undefined');
    await waitRequest(path);
};
const release=async(page,path,body,status=200)=>{
    const observed=page.waitForResponse(response=>new URL(response.url()).pathname===path,{timeout:4000});
    const response=pending.get(path),bytes=typeof body==='string'?Buffer.from(body):body;
    response.writeHead(status,{'Content-Type':'application/octet-stream'});response.end(bytes);pending.delete(path);
    result.requests.push({path,event:'completed',status,bodySHA256:sha(bytes)});
    await(await observed).finished();await settle(page);
};
const cases=[
    ['byte-input/constructor-real-binary-document',async(page,record)=>{
        await page.evaluate(async()=>{
            const bytes=await(await fetch('/__byte_fixture/binary')).arrayBuffer();
            window.constructorBytes=bytes;window.constructorBefore=[...new Uint8Array(bytes)];
            window.previews.a=new window.ShortcutPreview({selector:'#preview-a',data:bytes,meta:true,variables:true});
        });
        record.document=await snapshot(page);assertFixture(record.document);
        assert.equal(await page.evaluate(()=>JSON.stringify([...new Uint8Array(window.constructorBytes)])===JSON.stringify(window.constructorBefore)),true);
    }],
    ['byte-input/existing-direct-binary-and-text-plist-controls',async(page,record)=>{
        await create(page,workflow('Initial'));
        record.controls=[];
        for(const format of ['binary','xml']){
            const returned=await page.evaluate(async format=>{
                const response=await fetch('/__byte_fixture/'+format);
                return typeof window.previews.a.load(format==='binary'?await response.arrayBuffer():await response.text());
            },format);
            assert.equal(returned,'undefined');const state=await snapshot(page);assertFixture(state);record.controls.push({format,state});
        }
    }],
    ['byte-input/byte-views-are-bounded-and-cross-realm',async(page,record)=>{
        await create(page,workflow('Initial'));record.views=[];
        for(const kind of ['Uint8Array','DataView','cross-realm-buffer','cross-realm-view']){
            record.views.push(await page.evaluate(async kind=>{
                const source=new Uint8Array(await(await fetch('/__byte_fixture/binary')).arrayBuffer());
                const realm=document.getElementById('realm').contentWindow;
                const backing=new (kind.startsWith('cross')?realm.Uint8Array:Uint8Array)(source.length+16);
                backing.fill(0x5a);backing.set(source,7);
                let input;
                if(kind==='Uint8Array')input=new Uint8Array(backing.buffer,7,source.length);
                if(kind==='DataView')input=new DataView(backing.buffer,7,source.length);
                if(kind==='cross-realm-buffer')input=backing.buffer.slice(7,7+source.length);
                if(kind==='cross-realm-view')input=new realm.DataView(backing.buffer,7,source.length);
                const before=[...backing];const returnType=typeof window.previews.a.load(input);
                return {kind,returnType,same:JSON.stringify(before)===JSON.stringify([...backing]),
                    foreignArrayBuffer:kind==='cross-realm-buffer'&&!(input instanceof ArrayBuffer),
                    foreignView:kind==='cross-realm-view'&&!(input instanceof DataView)};
            },kind));
            assertFixture(await snapshot(page));
        }
        for(const value of record.views){assert.equal(value.returnType,'undefined');assert.equal(value.same,true);}
        assert.equal(record.views[2].foreignArrayBuffer,true);assert.equal(record.views[3].foreignView,true);
    }],
    ['byte-input/utf8-json-xml-and-constructor-text',async(page,record)=>{
        const data=workflow('JSON עברית 😀',2);await create(page,workflow('Initial'));record.inputs=[];
        for(const kind of ['json-string-constructor','xml-string-constructor','json-buffer','json-view-bom','xml-view']){
            const actual=await page.evaluate(async({kind,data})=>{
                const json=JSON.stringify(data);
                let value;
                if(kind==='json-string-constructor')value=json;
                if(kind==='xml-string-constructor')value=await(await fetch('/__byte_fixture/xml')).text();
                if(kind==='json-buffer')value=new TextEncoder().encode(json).buffer;
                if(kind==='json-view-bom')value=new TextEncoder().encode('\uFEFF'+json);
                if(kind==='xml-view')value=new DataView(await(await fetch('/__byte_fixture/xml')).arrayBuffer());
                const before=typeof value==='string'?value:JSON.stringify([...new Uint8Array(ArrayBuffer.isView(value)?value.buffer:value)]);
                if(kind.endsWith('constructor'))window.previews.a=new window.ShortcutPreview({selector:'#preview-a',data:value,framework7:window.previews.a.framework7});
                else if(window.previews.a.load(value)!==undefined)throw new Error('load must return void');
                return {kind,before,after:typeof value==='string'?value:JSON.stringify([...new Uint8Array(ArrayBuffer.isView(value)?value.buffer:value)])};
            },{kind,data});
            assert.equal(actual.before,actual.after);
            const state=await snapshot(page);kind.startsWith('xml')?assertFixture(state):assertDocument(state,data);
            record.inputs.push({kind,state});
        }
    }],
    ['byte-input/url-preserves-real-binary-typed-values',async(page,record)=>{
        await create(page,workflow('Initial'));const path='/__byte_pending/binary';
        await request(page,path);await release(page,path,fixtureFiles.binary);
        record.document=await snapshot(page);assertFixture(record.document);assert.deepEqual(record.previewErrors,[]);
    }],
    ['byte-input/file-blob-and-cross-realm-file',async(page,record)=>{
        await create(page,workflow('Initial'));record.files=[];
        for(const kind of ['Blob','File','cross-realm-File']){
            const accepted=await page.evaluate(async kind=>{
                const bytes=await(await fetch('/__byte_fixture/binary')).arrayBuffer();
                const realm=document.getElementById('realm').contentWindow;
                const file=kind==='Blob'?new Blob([bytes],{type:'application/octet-stream'}):
                    kind==='File'?new File([bytes],'קיצור.shortcut',{type:'application/octet-stream'}):
                        new realm.File([bytes],'foreign.shortcut',{type:'application/octet-stream'});
                return await window.previews.a.loadFile(file);
            },kind);
            assert.equal(accepted,true);const state=await snapshot(page);assertFixture(state);record.files.push({kind,accepted,state});
        }
    }],
    ['byte-input/invalid-input-keeps-previous-document-and-dom',async(page,record)=>{
        const data=workflow('Prior valid document',2);await create(page,data);
        record.invalid=await page.evaluate(()=>{
            const p=window.previews.a,prior=p.data,html=document.querySelector('#preview-a').innerHTML;
            const values=[null,[],42,'"text"','null','[]',{WFWorkflowActions:'invalid'},
                {WFWorkflowActions:[null]},{WFWorkflowActions:[{WFWorkflowActionIdentifier:42}]},
                '<plist><dict><key>broken</key>',new TextEncoder().encode('bplist00broken').buffer,new Blob(['not synchronous'])];
            return values.map((value,index)=>{
                let error;
                try{p.load(value);}catch(reason){error={name:reason.name,message:reason.message};}
                return {index,error,sameData:p.data===prior,sameDOM:document.querySelector('#preview-a').innerHTML===html};
            });
        });
        assert.equal(record.invalid.length,12);
        for(const item of record.invalid){assert.ok(item.error,'Input '+item.index+' must fail explicitly');assert.equal(item.sameData,true);assert.equal(item.sameDOM,true);}
        assertDocument(await snapshot(page),data);
    }],
    ['byte-input/current-url-parse-error-still-logs-once',async(page,record)=>{
        const data=workflow('Prior valid URL document',2);await create(page,data);
        await page.evaluate(()=>{window.priorData=window.previews.a.data;window.priorHTML=document.querySelector('#preview-a').innerHTML;});
        const path='/__byte_pending/current-error';await request(page,path);
        await release(page,path,Buffer.from('bplist00broken'));
        record.document=await snapshot(page);assertDocument(record.document,data);
        assert.equal(record.previewErrors.length,1);
        assert.equal(await page.evaluate(()=>window.previews.a.data===window.priorData&&document.querySelector('#preview-a').innerHTML===window.priorHTML),true);
    }],
    ['byte-input/file-supersedes-pending-binary-url-body',async(page,record)=>{
        await create(page,workflow('Initial'));const path='/__byte_pending/body-race';
        await request(page,path);
        const observed=page.waitForResponse(response=>new URL(response.url()).pathname===path,{timeout:4000});
        const response=pending.get(path);response.writeHead(200,{'Content-Type':'application/octet-stream'});response.flushHeaders();
        const browserResponse=await observed;record.headersObserved=browserResponse.status();
        const latest=workflow('Latest File עברית',3);
        assert.equal(await page.evaluate(async data=>window.previews.a.loadFile(new File([JSON.stringify(data)],'latest.json')) ,latest),true);
        response.end(fixtureFiles.binary);pending.delete(path);await browserResponse.finished();await settle(page);
        record.document=await snapshot(page);assertDocument(record.document,latest);assert.deepEqual(record.previewErrors,[]);
    }],
    ['byte-input/new-direct-load-cancels-file-with-boolean-result',async(page,record)=>{
        await create(page,workflow('Initial'));const latest=workflow('Direct beats File',3);
        record.outcome=await page.evaluate(async latest=>{
            const pending=window.previews.a.loadFile(new Blob([JSON.stringify({WFWorkflowName:'Older File',WFWorkflowActions:[]})]));
            const returned=window.previews.a.load(latest);return {accepted:await pending,returnType:typeof returned};
        },latest);
        assert.deepEqual(record.outcome,{accepted:false,returnType:'undefined'});assertDocument(await snapshot(page),latest);
    }],
    ['byte-input/file-read-and-decode-errors-have-explicit-contract',async(page,record)=>{
        const data=workflow('Last valid file document',2);await create(page,data);
        record.outcomes=await page.evaluate(async()=>{
            const p=window.previews.a,prior=p.data,html=document.querySelector('#preview-a').innerHTML;
            const results=[];
            // Explicit synthetic I/O failure; successful file cases use native Blob/File.
            class UnreadableBlob extends Blob{async arrayBuffer(){throw new Error('Synthetic file read failure');}}
            for(const file of [new UnreadableBlob(),new Blob(['bplist00broken']),new Blob(['{"WFWorkflowActions":"bad"}'])]){
                let error;try{await p.loadFile(file);}catch(reason){error={name:reason.name,message:reason.message};}
                results.push({error,sameData:p.data===prior,sameDOM:document.querySelector('#preview-a').innerHTML===html});
            }
            const old=p.loadFile(new UnreadableBlob());p.load(prior);results.push({staleResult:await old});
            return results;
        });
        assert.equal(record.outcomes.length,4);
        for(const item of record.outcomes.slice(0,3)){assert.ok(item.error);assert.equal(item.sameData,true);assert.equal(item.sameDOM,true);}
        assert.equal(record.outcomes[3].staleResult,false);assert.deepEqual(record.previewErrors,[]);assertDocument(await snapshot(page),data);
    }],
    ['byte-input/instances-and-opaque-object-data-stay-independent',async(page,record)=>{
        const a=workflow('A initial'),b=workflow('B independent',3);
        await create(page,a);await create(page,b,'b');
        const path='/__byte_pending/independent';await request(page,path);
        record.object=await page.evaluate(()=>{
            const value={WFWorkflowName:'Opaque object',WFWorkflowActions:[],Unknown:{value:false,number:0}},
                before=JSON.stringify(value),returned=window.previews.b.load(value);
            return {identity:window.previews.b.data===value,unchanged:before===JSON.stringify(value),returnType:typeof returned};
        });
        await release(page,path,fixtureFiles.binary);assertFixture(await snapshot(page));
        assert.deepEqual(record.object,{identity:true,unchanged:true,returnType:'undefined'});
        assertDocument(await snapshot(page,'b'),{WFWorkflowName:'Opaque object',WFWorkflowActions:[]});
    }],
];
const selected=process.env.PREVIEW_CASE_FILTER?cases.filter(([id])=>process.env.PREVIEW_CASE_FILTER.split(',').some(prefix=>id.startsWith(prefix))):cases;
if(!selected.length)throw new Error('No selected cases');
let browser;
try{
    await server.listen();browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
    result.browserVersion=browser.version();
    for(const[id,exercise]of selected){
        const record={id,status:'INCOMPLETE',previewErrors:[]},page=await browser.newPage();
        page.setDefaultTimeout(2000);
        page.on('pageerror',error=>result.pageErrors.push({id,message:error.message}));
        page.on('console',message=>{if(message.type()==='error'&&message.text().startsWith('[preview-shortcut]'))record.previewErrors.push(message.text());});
        try{
            await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__byte_host');
            await page.evaluate(async()=>{
                window.ShortcutPreview=(await import('/src/main.ts')).ShortcutPreview;
                window.catalog=(await import('/src/actions.ts')).actions;window.catalogBefore=JSON.stringify(window.catalog);window.previews={};
            });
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