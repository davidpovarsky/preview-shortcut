import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,relative,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(process.env.PREVIEW_SOURCE??process.cwd());
const distribution=resolve(process.env.PREVIEW_PACKAGE_DIR);
const output=resolve(process.env.PREVIEW_EVIDENCE);
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const sha=b=>createHash('sha256').update(b).digest('hex');
const fixtureRoot=resolve(root,'test/fixtures/catalog-empty-values-20261206');
const manifestBytes=readFileSync(resolve(fixtureRoot,'manifest.json'));
const manifest=JSON.parse(manifestBytes);
const catalogBytes=readFileSync(resolve(root,'test/fixtures/cherri-catalog-674-20261206/catalog.original.json'));
assert.equal(sha(catalogBytes),'40bae346ab7046010dd13c1974e5950304a2ac6d5245e1d5bb3c2f1d5b28bc14');
const catalog=JSON.parse(catalogBytes);
const resources=new Map([['/catalog.json',['application/json',catalogBytes]]]);
const filePins=[];
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'};
function include(directory){
  for(const name of readdirSync(directory)){
    const path=resolve(directory,name);
    if(statSync(path).isDirectory())include(path);
    else{
      const bytes=readFileSync(path);
      resources.set('/dist/'+relative(resolve(distribution,'dist'),path).split('\\').join('/'),[types[extname(path)]??'application/octet-stream',bytes]);
      filePins.push({path,sha256:sha(bytes),bytes:bytes.length});
    }
  }
}
include(resolve(distribution,'dist'));
for(const [name,record]of Object.entries(manifest.cases)){
  const bytes=readFileSync(resolve(fixtureRoot,name+'.shortcut'));
  assert.equal(sha(bytes),record.shortcutSHA256);
  resources.set('/fixture/'+name,['application/octet-stream',bytes]);
}
resources.set('/', ['text/html','<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/dist/main.css"><script type="module" src="/host.mjs"></script></head><body><main id="preview"></main></body></html>']);
resources.set('/host.mjs',['text/javascript',[
 "import * as shared from '/dist/main.mjs';window.shared=shared;",
 "window.catalog=await(await fetch('/catalog.json')).json();",
 // The unchanged baseline has no adapter: it still loads the same real graph.
 // The first semantic title assertion then captures its actual raw-ID defect.
 "window.registration=shared.registerActionCatalog?shared.registerActionCatalog(window.catalog):null;",
 "window.replace=value=>{window.catalogPreview?.destroy();window.catalogPreview=new shared.ShortcutPreview({selector:'#preview',data:value,header:true,meta:true,variables:true});window.before=JSON.stringify(window.catalogPreview.data);};",
 "window.load=async name=>{window.replace(await(await fetch('/fixture/'+name)).arrayBuffer());};",
 "await window.load('shortcuts');window.ready=true;",
].join('\n')]);
const server=createServer((request,response)=>{
 const r=resources.get(request.url);if(!r){response.writeHead(404);response.end();return;}
 response.writeHead(200,{'Content-Type':r[0],'Cache-Control':'no-store'});response.end(r[1]);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
await mkdir(output);
const result={schema:'preview-exact-descriptor-consumer/1',startedUTC:new Date().toISOString(),
 testSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),catalogSHA256:sha(catalogBytes),fixtureManifestSHA256:sha(manifestBytes),
 bundleSHA256:sha(readFileSync(resolve(distribution,'dist/main.mjs'))),
 packageFiles:filePins.map(({path,...rest})=>({path:relative(distribution,path),...rest})),
 compilerInvocations:0,nativeRuntimeInvocations:0,observedAppleAX:false,cases:[],pageErrors:[],status:'INCOMPLETE'};
const card=index=>'#preview .card[data-action-index="'+index+'"]';
const headers=page=>page.locator('#preview .card[data-action-index] .sp-action-title').allTextContents();
function referenceEdges(actions){
 const rows=[];function visit(value,index){if(!value||typeof value!=='object')return;
 if(value.Type==='ActionOutput'&&typeof value.OutputUUID==='string')rows.push({index,uuid:value.OutputUUID});
 for(const child of Object.values(value))visit(child,index);}
 actions.forEach((a,i)=>visit(a.WFWorkflowActionParameters,i));return rows;
}
async function originalFamily(page,name,record){
 const actions=manifest.cases[name].actions;
 const expected=actions.map(action=>{
  const rows=catalog.actions.filter(a=>a.shortcutIdentifier===action.WFWorkflowActionIdentifier);
  assert.equal(rows.length,1,'original fixture needs an unambiguous canonical action');
  return rows[0].title;
 });
 record.titles=await headers(page);
 assert.deepEqual(record.titles,expected);
 assert.deepEqual(await page.evaluate(()=>window.catalogPreview.data.WFWorkflowActions),actions);
 assert.equal(await page.evaluate(()=>JSON.stringify(window.catalogPreview.data)===window.before),true);
 assert.deepEqual(await page.locator('#preview .card[data-action-index]').evaluateAll(ns=>ns.map(n=>+n.dataset.actionIndex)),actions.map((_,i)=>i));
 const expectedEdges=referenceEdges(actions).map(x=>x.index+':'+x.uuid).sort();
 record.referenceEdges=await page.locator('#preview .card[data-action-index] .sp-variable-value[href^="#action-"]').evaluateAll(ns=>ns.map(n=>n.closest('.card[data-action-index]').dataset.actionIndex+':'+n.getAttribute('href').slice(8)).sort());
 assert.deepEqual(record.referenceEdges,expectedEdges);
 record.actionCount=actions.length;
 record.registration=await page.evaluate(()=>({actions:window.registration?.actionCount,identifiers:Object.keys(window.registration?.metadata??{}).length,conflicts:window.registration?.conflicts.length}));
 assert.equal(record.registration.actions,674);
}
async function inspect(page,index,key,label,value,record){
 await page.locator('#preview .sp-open-details').click();
 await page.locator('#preview .sp-modal [data-outline-inspect="'+index+'"]').click();
 const panel=page.locator('#preview .sp-modal .sp-action-parameters');
 record.heading=await panel.locator('.sp-parameter-heading').textContent();
 const node=panel.locator('[data-parameter-path="/WFWorkflowActions/'+index+'/WFWorkflowActionParameters/'+key+'"]');
 assert.equal(await node.locator('.sp-parameter-key').first().textContent(),label);
 assert.equal(await node.locator('.sp-parameter-value').first().textContent(),JSON.stringify(value));
 await page.locator('#preview .sp-close-details').click();
}
async function jump(page,name,index,producer,record){
 const uuid=manifest.cases[name].actions[producer].WFWorkflowActionParameters.UUID;
 const link=page.locator(card(index)+' .sp-variable-value[href="#action-'+uuid+'"]');
 assert.equal(await link.count(),1);await link.click();
 assert.equal(await page.evaluate(()=>document.activeElement?.dataset.actionIndex),String(producer));
 record.focusedProducerIndex=producer;
}
const cases=[
 ['original-shortcuts/exact-descriptor-disclosure-and-keyboard-rtl',async(page,record)=>{
  await page.evaluate(()=>document.documentElement.dir='rtl');
  const disclosures=page.locator('#preview .sp-app-intent-disclosure');
  assert.equal(await disclosures.count(),7);
  assert.equal(await page.locator('#preview .sp-app-intent-disclosure[open]').count(),0);
  const first=page.locator(card(0)+' .sp-app-intent-disclosure');
  assert.equal(await first.getAttribute('open'),null);
  const body=first.locator('ul');
  assert.equal(await body.isVisible(),false);
  assert.equal(await first.locator('summary').textContent(),'Action details');
  const contracted=await page.locator(card(0)).boundingBox();
  await first.locator('summary').focus();
  await page.keyboard.press('Enter');
  assert.equal(await body.isVisible(),true);
  const expanded=await page.locator(card(0)).boundingBox();
  assert.ok(expanded.height>contracted.height);
  for(const [key,value]of Object.entries(manifest.cases.shortcuts.actions[0].WFWorkflowActionParameters.AppIntentDescriptor)){
   assert.ok((await body.textContent()).includes(key));assert.ok((await body.textContent()).includes(String(value)));
  }
  await page.keyboard.press('Space');
  assert.equal(await body.isVisible(),false);
  await first.locator('summary').click();
  assert.equal(await body.isVisible(),true);
  await first.locator('summary').click();
  assert.equal(await body.isVisible(),false);
  assert.equal(await page.evaluate(()=>JSON.stringify(window.catalogPreview.data)===window.before),true);
  record.height={contracted:contracted.height,expanded:expanded.height};
  record.descriptor=manifest.cases.shortcuts.actions[0].WFWorkflowActionParameters.AppIntentDescriptor;
  await page.screenshot({path:resolve(output,'compact-shortcuts-rtl.png'),fullPage:true});
 }],
 ['original-freeform/full-details-and-source-preservation',async(page,record)=>{
  await page.evaluate(()=>window.load('freeform'));
  assert.equal(await page.locator('#preview .sp-app-intent-disclosure').count(),manifest.cases.freeform.actions.length);
  await page.locator('#preview .sp-open-details').click();
  await page.locator('#preview .sp-modal [data-outline-inspect="2"]').click();
  const panel=page.locator('#preview .sp-modal .sp-action-parameters');
  const descriptor=manifest.cases.freeform.actions[2].WFWorkflowActionParameters.AppIntentDescriptor;
  // The original Parameters explorer lazily creates stored children after a real disclosure toggle.
  await panel.locator('[data-parameter-path="/WFWorkflowActions/2/WFWorkflowActionParameters/AppIntentDescriptor"] > details > summary').click();
  for(const [key,value]of Object.entries(descriptor)){
   const node=panel.locator('[data-parameter-path="/WFWorkflowActions/2/WFWorkflowActionParameters/AppIntentDescriptor/'+key+'"]');
   assert.equal(await node.locator('.sp-parameter-value').first().textContent(),JSON.stringify(value));
  }
  record.descriptor=descriptor;
  await page.locator('#preview .sp-close-details').click();
  assert.ok((await page.locator(card(2)).textContent()).includes('טקסט <&> 🙂'));
  assert.equal(await page.evaluate(()=>JSON.stringify(window.catalogPreview.data)===window.before),true);
 }],
 ['original-preview/descriptor-disclosure-preserves-exact-decimal-and-reference-focus',async(page,record)=>{
  await page.evaluate(()=>window.load('preview'));
  assert.equal(await page.locator('#preview .sp-app-intent-disclosure').count(),manifest.cases.preview.actions.length);
  const disclosure=page.locator(card(3)+' .sp-app-intent-disclosure');
  await disclosure.locator('summary').click();
  assert.equal(await disclosure.locator('ul').isVisible(),true);
  await jump(page,'preview',3,2,record);
  assert.ok((await page.locator(card(3)).textContent()).includes('640.5'));
  await inspect(page,3,'width','width',640.5,record);
  assert.equal(await page.evaluate(()=>JSON.stringify(window.catalogPreview.data)===window.before),true);
 }],
 ['synthetic/unknown-and-mismatched-descriptors-stay-expanded',async(page,record)=>{
  record.expected=await page.evaluate(()=>{
   const original=window.catalogPreview.data.WFWorkflowActions[0];
   const id=original.WFWorkflowActionIdentifier;
   const descriptor=original.WFWorkflowActionParameters.AppIntentDescriptor;
   const make=(data,identifier=id)=>({WFWorkflowActionIdentifier:identifier,WFWorkflowActionParameters:{AppIntentDescriptor:data}});
   const missing={...descriptor};delete missing.Name;
   const mutated=[
    make({...descriptor,Future:{Name:'UNRECOGNIZED <&> שלום',zero:0}}),
    make({...descriptor,Name:'MISMATCHED <&> שלום'}),
    make({...descriptor,ActionRequiresAppInstallation:false}),
    make(missing),
    make(descriptor,id.toUpperCase()),
    make(descriptor,'example.unknown'),
   ];
   window.replace({WFWorkflowActions:mutated});
   return mutated;
  });
  assert.equal(await page.locator('#preview .sp-app-intent-disclosure').count(),0);
  assert.ok((await page.locator(card(0)).textContent()).includes('UNRECOGNIZED <&> שלום'));
  assert.ok((await page.locator(card(1)).textContent()).includes('MISMATCHED <&> שלום'));
  assert.ok((await page.locator(card(2)).textContent()).includes('ActionRequiresAppInstallation'));
  assert.equal(await page.evaluate(()=>JSON.stringify(window.catalogPreview.data)===window.before),true);
  await page.screenshot({path:resolve(output,'unknown-descriptors-expanded.png'),fullPage:true});
 }],
 ['synthetic/host-only-metadata-and-catalog-removal-cannot-hide-descriptors',async(page,record)=>{
  record.result=await page.evaluate(()=>{
   const original=structuredClone(window.catalogPreview.data);
   const id=original.WFWorkflowActions[0].WFWorkflowActionIdentifier;
   window.shared.clearActionMetadata();
   window.shared.registerActionMetadata({[id]:{title:'Host title'}});
   window.replace(original);
   const hostOnly=document.querySelectorAll('.sp-app-intent-disclosure').length;
   window.shared.registerActionCatalog(window.catalog);
   window.replace(original);
   const registered=document.querySelectorAll('.sp-app-intent-disclosure').length;
   window.shared.registerActionCatalog({ok:true,version:'2',count:0,actions:[]});
   window.replace(original);
   const removed=document.querySelectorAll('.sp-app-intent-disclosure').length;
   return {hostOnly,registered,removed,unchanged:JSON.stringify(window.catalogPreview.data)===window.before};
  });
  assert.deepEqual(record.result,{hostOnly:0,registered:7,removed:0,unchanged:true});
 }],
];
const selected=process.env.PREVIEW_CASES?JSON.parse(process.env.PREVIEW_CASES):cases.map(([name])=>name);
assert.ok(selected.length&&new Set(selected).size===selected.length&&selected.every(n=>cases.some(([name])=>n===name)));
result.selectedCases=selected;
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 result.browserVersion=browser.version();
 for(const [name,run]of cases.filter(([name])=>selected.includes(name))){
  const record={name,startedUTC:new Date().toISOString(),status:'INCOMPLETE'};result.cases.push(record);
  const context=await browser.newContext({viewport:{width:name.startsWith('original-shortcuts/')?390:900,height:900}});
  const page=await context.newPage();page.setDefaultTimeout(5000);
  page.on('pageerror',e=>result.pageErrors.push({case:name,message:e.message}));
  try{await page.goto(url);await page.waitForFunction(()=>window.ready);await run(page,record);record.status='PASS';}
  catch(error){record.status='FAIL';record.error=error.stack;await page.screenshot({path:resolve(output,'failure-'+result.cases.length+'.png'),fullPage:true});}
  finally{record.completedUTC=new Date().toISOString();await context.close();}
 }
 result.status=result.cases.every(x=>x.status==='PASS')&&!result.pageErrors.length?'PASS':'FAIL';
}catch(error){result.status='FAIL';result.error=error.stack;}
finally{
 if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
 for(const pin of filePins)assert.equal(sha(readFileSync(pin.path)),pin.sha256);
 for(const [name,fixture]of Object.entries(manifest.cases))assert.equal(sha(readFileSync(resolve(fixtureRoot,name+'.shortcut'))),fixture.shortcutSHA256);
 assert.equal(sha(readFileSync(resolve(root,'test/fixtures/cherri-catalog-674-20261206/catalog.original.json'))),result.catalogSHA256);
 result.completedUTC=new Date().toISOString();
 await writeFile(resolve(output,'result.original.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({status:result.status,cases:result.cases.map(({name,status,error})=>({name,status,error})),pageErrors:result.pageErrors,resultSHA256:sha(readFileSync(resolve(output,'result.original.json')))}));
 if(result.status!=='PASS')process.exitCode=1;
}
