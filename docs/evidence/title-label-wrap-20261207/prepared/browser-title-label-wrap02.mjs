import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {resolve,relative,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(process.env.PREVIEW_SOURCE??process.cwd());
const distribution=resolve(process.env.PREVIEW_PACKAGE_DIR);
const output=resolve(process.env.PREVIEW_EVIDENCE);
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const fixture=resolve(root,'test/fixtures/catalog-empty-values-20261206/shortcuts.shortcut');
const fixtureBytes=readFileSync(fixture);
assert.equal(sha(fixtureBytes),'84831bc62c41080b440e16615884cdacf65dd2451ef76568d79a510c83cab52a');
const catalogPath=resolve(root,'test/fixtures/cherri-catalog-674-20261206/catalog.original.json');
const catalogBytes=readFileSync(catalogPath);
assert.equal(sha(catalogBytes),'40bae346ab7046010dd13c1974e5950304a2ac6d5245e1d5bb3c2f1d5b28bc14');
const resources=new Map([
 ['/catalog.json',['application/json',catalogBytes]],
 ['/fixture.shortcut',['application/octet-stream',fixtureBytes]],
]);
const pins=[];
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'};
function include(directory){
 for(const name of readdirSync(directory)){
  const path=resolve(directory,name);
  if(statSync(path).isDirectory())include(path);
  else{
   const bytes=readFileSync(path);
   resources.set('/dist/'+relative(resolve(distribution,'dist'),path).split('\\').join('/'),[types[extname(path)]??'application/octet-stream',bytes]);
   pins.push({path,bytes:bytes.length,sha256:sha(bytes)});
  }
 }
}
include(resolve(distribution,'dist'));
resources.set('/', ['text/html','<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/dist/main.css"><script type="module" src="/host.mjs"></script></head><body><main id="preview"></main></body></html>']);
resources.set('/host.mjs',['text/javascript',[
 "import {registerActionCatalog,ShortcutPreview} from '/dist/main.mjs';",
 "registerActionCatalog(await(await fetch('/catalog.json')).json());",
 "window.replace=value=>{window.headerPreview?.destroy();window.headerPreview=new ShortcutPreview({selector:'#preview',data:value,header:true,meta:true,variables:true});window.originalGraph=JSON.stringify(window.headerPreview.data);};",
 "window.replace(await(await fetch('/fixture.shortcut')).arrayBuffer());window.ready=true;",
].join('\n')]);
const server=createServer((request,response)=>{
 const resource=resources.get(request.url);
 if(!resource){response.writeHead(404);response.end();return;}
 response.writeHead(200,{'Content-Type':resource[0],'Cache-Control':'no-store'});response.end(resource[1]);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
await mkdir(output);
const result={schema:'preview-title-label-wrap-browser/1',startedUTC:new Date().toISOString(),
 sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
 sourceStatus:execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim(),
 testSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),
 fixtureSHA256:sha(fixtureBytes),catalogSHA256:sha(catalogBytes),
 packageFiles:pins.map(({path,...rest})=>({path:relative(distribution,path),...rest})),
 cases:[],pageErrors:[],consoleErrors:[],requests:[],status:'INCOMPLETE',
 priorBrowserCasesRun:0,compilerInvocations:0,nativeRuntimeInvocations:0,sitePublished:false};
const cases=[
 {name:'original-shortcuts/title-label-text-320-ltr',width:320,direction:'ltr'},
 {name:'original-shortcuts/title-label-text-320-rtl',width:320,direction:'rtl'},
 {name:'original-shortcuts/title-label-text-390-rtl',width:390,direction:'rtl'},
];
const expectedTitles=['Rename Shortcut','Add Shortcut to Home Screen','Change Shortcut Icon',
 'Get Shortcut Attributes','Set Shortcut Attributes','Move Shortcut','Open Folder'];
const expectedLabels=[['name','shortcut'],['image','shortcut','title'],['shortcut'],
 ['attribute','shortcut'],['attribute','operation','shortcut','state'],['folder','shortcuts'],['target']];
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PREVIEW_BROWSER_EXECUTABLE,headless:true});
 result.browserVersion=browser.version();
 for(const spec of cases){
  const row={name:spec.name,startedUTC:new Date().toISOString(),status:'INCOMPLETE'};
  result.cases.push(row);
  const context=await browser.newContext({viewport:{width:spec.width,height:844},hasTouch:true});
  const page=await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror',error=>result.pageErrors.push({case:spec.name,message:String(error)}));
  page.on('console',message=>{if(message.type()==='error')result.consoleErrors.push({case:spec.name,message:message.text()});});
  page.on('request',request=>result.requests.push({case:spec.name,method:request.method(),url:request.url()}));
  try{
   await page.goto(origin+'/',{waitUntil:'networkidle'});
   await page.waitForFunction(()=>window.ready===true);
   await page.evaluate(direction=>{document.documentElement.dir=direction;},spec.direction);
   await page.evaluate(()=>document.fonts.ready);
   assert.equal(await page.locator('#shortcut-input').count(),1);
   assert.equal(await page.locator('#preview .card[data-action-index]').count(),7);
   assert.deepEqual(await page.locator('#preview .card[data-action-index] .sp-action-title').allTextContents(),expectedTitles);
   row.geometry=await page.evaluate(()=>{
    const boxes=[];
    const plain=r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height});
    const cards=[...document.querySelectorAll('#preview .card[data-action-index]')];
    const labelTexts=[];
    for(const card of cards){
     const index=Number(card.dataset.actionIndex),cardBox=card.getBoundingClientRect();
     const header=card.querySelector('.action-header .item-title');
     if(!header)throw new Error('Original action title wrapper absent at '+index);
     const labels=[...card.querySelectorAll('.item-inner > .item-title')].filter(node=>
      !node.closest('.action-header')&&!node.closest('details:not([open])')&&node.closest('[data-action-index]')===card&&node.getClientRects().length>0);
     labelTexts.push(labels.map(node=>node.textContent));
     for(const [kind,nodes] of [['title',[header]],['label',labels]]){
      for(const node of nodes){
       const box=node.getBoundingClientRect(),walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),texts=[];
       while(walker.nextNode()){
        const text=walker.currentNode;if(!text.nodeValue.trim())continue;
        const range=document.createRange();range.selectNodeContents(text);
        texts.push({text:text.nodeValue,rects:[...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(plain)});
       }
       const clipped=texts.flatMap(t=>t.rects.filter(r=>r.left<box.left-1||r.right>box.right+1||r.top<box.top-1||r.bottom>box.bottom+1).map(rect=>({text:t.text,rect})));
       boxes.push({kind,index,text:node.textContent,box:plain(box),card:plain(cardBox),texts,clipped,
        whiteSpace:getComputedStyle(node).whiteSpace,textOverflow:getComputedStyle(node).textOverflow,
        overflow:getComputedStyle(node).overflow,flexShrink:getComputedStyle(node).flexShrink});
      }
     }
    }
    return {direction:document.documentElement.dir,boxes,labelTexts,
     clipped:boxes.flatMap(b=>b.clipped.map(c=>({kind:b.kind,index:b.index,...c}))),
     documentWidth:document.documentElement.clientWidth,documentScrollWidth:document.documentElement.scrollWidth};
   });
   row.sourceUnchanged=await page.evaluate(()=>JSON.stringify(window.headerPreview.data)===window.originalGraph);
   await page.screenshot({path:resolve(output,'title-label-'+spec.width+'-'+spec.direction+'.png'),fullPage:true});
   assert.deepEqual(row.geometry.labelTexts,expectedLabels,'exact original generic parameter labels');
   assert.equal(row.geometry.boxes.filter(b=>b.kind==='title').length,7,'all original action titles');
   assert.equal(row.geometry.boxes.filter(b=>b.kind==='label').length,15,'all original visible parameter labels');
   assert.equal(row.sourceUnchanged,true,'raw workflow changed during layout');
   assert.ok(row.geometry.boxes.every(b=>b.box.width>0&&b.box.height>0&&b.texts.length>0&&
    b.box.left>=b.card.left-1&&b.box.right<=b.card.right+1&&b.box.top>=b.card.top-1&&b.box.bottom<=b.card.bottom+1),'title/label box escapes original card');
   assert.equal(row.geometry.clipped.length,0,'action title/parameter label text clipped: '+JSON.stringify(row.geometry.clipped));
   assert.ok(row.geometry.documentScrollWidth<=row.geometry.documentWidth+1,'document horizontally overflows');
   row.status='PASS';
  }catch(error){row.status='FAIL';row.error=error.stack??String(error);}
  finally{row.completedUTC=new Date().toISOString();await context.close();}
 }
 assert.equal(result.pageErrors.length,0,'browser page errors');
 assert.equal(result.consoleErrors.length,0,'browser console errors');
 assert.ok(result.requests.every(r=>r.method==='GET'&&r.url.startsWith(origin+'/')),'unexpected network request');
 result.packageUnchanged=pins.every(p=>sha(readFileSync(p.path))===p.sha256);
 result.fixtureUnchanged=sha(readFileSync(fixture))===result.fixtureSHA256;
 result.catalogUnchanged=sha(readFileSync(catalogPath))===result.catalogSHA256;
 assert.ok(result.packageUnchanged&&result.fixtureUnchanged&&result.catalogUnchanged,'input changed');
 result.status=result.cases.every(c=>c.status==='PASS')?'PASS':'FAIL';
}catch(error){result.status='FAIL';result.error=error.stack??String(error);}
finally{
 if(browser)await browser.close();
 await new Promise(done=>server.close(done));
 result.completedUTC=new Date().toISOString();
 await writeFile(resolve(output,'result.original.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({status:result.status,cases:result.cases.map(c=>({name:c.name,status:c.status,clipped:c.geometry?.clipped.length})),pageErrors:result.pageErrors.length,result:resolve(output,'result.original.json')}));
}
if(result.status!=='PASS')process.exitCode=1;
