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
const result={schema:'preview-canonical-catalog-consumer/1',startedUTC:new Date().toISOString(),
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
 ['original-shortcuts/canonical-cards-and-source-preservation',async(page,record)=>{
  await page.evaluate(()=>document.documentElement.dir='rtl');
  await originalFamily(page,'shortcuts',record);
  assert.equal(await page.locator(card(1)+' .sp-empty-value').getAttribute('aria-label'),'Empty text');
  await jump(page,'shortcuts',1,0,record);
  await page.screenshot({path:resolve(output,'shortcuts-catalog-rtl.png'),fullPage:true});
 }],
 ['original-freeform/canonical-details-and-producer-navigation',async(page,record)=>{
  await page.evaluate(()=>window.load('freeform'));await originalFamily(page,'freeform',record);
  await inspect(page,2,'string','string','טקסט <&> 🙂',record);
  assert.equal(record.heading,'Action 3: Add Text to Freeform Board');
  await jump(page,'freeform',2,1,record);
  assert.equal(await page.evaluate(()=>JSON.stringify(window.catalogPreview.data)===window.before),true);
 }],
 ['original-preview/canonical-details-and-exact-decimal',async(page,record)=>{
  await page.evaluate(()=>window.load('preview'));await originalFamily(page,'preview',record);
  await inspect(page,3,'width','width',640.5,record);
  assert.equal(record.heading,'Action 4: Resize Preview Documents');
  await jump(page,'preview',3,2,record);
  assert.equal(await page.evaluate(()=>JSON.stringify(window.catalogPreview.data)===window.before),true);
 }],
 ['synthetic/canonical-renamed-fields-and-unknown-parameter',async(page,record)=>{
  await page.evaluate(()=>window.replace({WFWorkflowActions:[
   {WFWorkflowActionIdentifier:'com.apple.shortcuts.DeleteWorkflowAction',WFWorkflowActionParameters:{entities:[],UnmappedStoredField:0}},
   {WFWorkflowActionIdentifier:'com.apple.shortcuts.CreateFolderAction',WFWorkflowActionParameters:{name:'',OpenWhenRun:false}},
  ]}));
  assert.deepEqual(await headers(page),['Delete Shortcuts','Create Shortcuts Folder']);
  record.labels=await page.locator(card(0)+' .item-title').allTextContents();
  assert.ok(record.labels.includes('shortcuts'));assert.ok(record.labels.includes('UnmappedStoredField'));
  assert.equal(record.labels.includes('entities'),false);
  await inspect(page,1,'OpenWhenRun','open',false,record);
  assert.equal(await page.locator(card(1)+' .sp-empty-value').getAttribute('aria-label'),'Empty text');
  assert.equal(await page.evaluate(()=>JSON.stringify(window.catalogPreview.data)===window.before),true);
 }],
 ['synthetic/alias-conflicts-and-specialized-precedence',async(page,record)=>{
  record.alias=await page.evaluate(()=>{
   const id='is.workflow.actions.display.always-on.set';
   const labels=window.shared.metadataFor(id)?.params;
   if(!labels||!Object.keys(labels).length)throw Error('Expected canonical common parameter labels');
   const key=Object.keys(labels)[0];
   window.replace({WFWorkflowActions:[{WFWorkflowActionIdentifier:id,WFWorkflowActionParameters:{[key]:false}}]});
   return {id,key,labels,title:window.shared.metadataFor(id).title??null};
  });
  assert.equal(record.alias.title,null);
  assert.deepEqual(await headers(page),['display.always-on.set']);
  const specialized=await page.evaluate(()=>{
   const document={WFWorkflowActions:[{WFWorkflowActionIdentifier:'is.workflow.actions.gettext',WFWorkflowActionParameters:{WFTextActionText:'Specialized text <&> 🙂'}}]};
   window.replace(document);const withCatalog=documentText();
   window.shared.clearActionMetadata();window.replace(document);const withoutCatalog=documentText();
   window.shared.registerActionCatalog(window.catalog);
   function documentText(){return window.document.querySelector('.card[data-action-index="0"]').textContent;}
   return {withCatalog,withoutCatalog,unchanged:JSON.stringify(window.catalogPreview.data)===window.before};
  });
  assert.equal(specialized.withCatalog,specialized.withoutCatalog);assert.equal(specialized.unchanged,true);
  record.specialized=specialized;
 }],
 ['synthetic/literal-rtl-metadata-and-atomic-refusal',async(page,record)=>{
  record.actual=await page.evaluate(()=>{
   const good={ok:true,version:'2',count:1,actions:[{name:'synthetic',shortcutIdentifier:'example.literal',title:'<b>שלום 🙂</b>',parameters:[{key:'WireKey',name:'<img src=x> ערך'}]}]};
   window.shared.registerActionCatalog(good);
   const bad={ok:true,version:'2',count:2,actions:[{...good.actions[0],title:'Replaced'}, {...good.actions[0],name:''}]};
   let refused=false;try{window.shared.registerActionCatalog(bad);}catch{refused=true;}
   window.replace({WFWorkflowActions:[{WFWorkflowActionIdentifier:'example.literal',WFWorkflowActionParameters:{WireKey:'value',Opaque:{WFSerializationType:'Future',Value:{keep:false}}}}]});
   return {refused,title:window.shared.metadataFor('example.literal').title,unchanged:JSON.stringify(window.catalogPreview.data)===window.before};
  });
  assert.equal(record.actual.refused,true);assert.equal(record.actual.title,'<b>שלום 🙂</b>');assert.equal(record.actual.unchanged,true);
  assert.deepEqual(await headers(page),['<b>שלום 🙂</b>']);
  assert.equal(await page.locator(card(0)+' .sp-action-title b,'+card(0)+' .item-title img').count(),0);
  assert.ok((await page.locator(card(0)+' .item-title').allTextContents()).includes('<img src=x> ערך'));
  await page.evaluate(()=>{window.shared.registerActionCatalog(window.catalog);return window.load('shortcuts');});
  assert.equal(await page.evaluate(()=>window.shared.metadataFor('example.literal')),null);
  assert.equal((await headers(page))[0],'Rename Shortcut');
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
