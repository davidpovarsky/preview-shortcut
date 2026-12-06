import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve, relative, extname} from 'node:path';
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
const resources=new Map();
const filePins=[];
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'};
function include(directory){
  for(const name of readdirSync(directory)){
    const path=resolve(directory,name);
    if(statSync(path).isDirectory())include(path);
    else {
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
  "import {ShortcutPreview} from '/dist/main.mjs';",
  "window.replace=value=>{window.emptyTextPreview?.destroy();window.emptyTextPreview=new ShortcutPreview({selector:'#preview',data:value,header:true,meta:true,variables:true});};",
  "window.load=async name=>{const bytes=await(await fetch('/fixture/'+name)).arrayBuffer();window.replace(bytes);window.original=structuredClone(window.emptyTextPreview.data);window.before=JSON.stringify(window.original);};",
  "await window.load('shortcuts');window.ready=true;",
].join('\n')]);
const server=createServer((request,response)=>{
  const r=resources.get(request.url);
  if(!r){response.writeHead(404);response.end();return;}
  response.writeHead(200,{'Content-Type':r[0],'Cache-Control':'no-store'});response.end(r[1]);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
await mkdir(output);
const result={schema:'preview-empty-text-catalog-consumer/1',startedUTC:new Date().toISOString(),
  testSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),fixtureManifestSHA256:sha(manifestBytes),
  bundleSHA256:sha(readFileSync(resolve(distribution,'dist/main.mjs'))),packageFiles:filePins.map(({path,...rest})=>({path:relative(distribution,path),...rest})),
  compilerInvocations:0,nativeRuntimeInvocations:0,observedAppleAX:false,cases:[],pageErrors:[],status:'INCOMPLETE'};
const row=async(page,index,key)=>page.evaluate(({index,key})=>{
  const card=document.querySelector('#preview .card[data-action-index="'+index+'"]');
  if(!card)throw Error('Missing exact action card');
  const names=[...card.querySelectorAll('.item-title')].filter(n=>n.textContent===key);
  if(names.length!==1)throw Error('Expected one exact original parameter label: '+key+'; got '+names.length);
  const li=names[0].closest('li');
  const value=li.querySelector('.sp-value,.sp-placeholder-value,[role="img"]');
  if(!value)throw Error('Missing parameter value');
  return {text:value.textContent,className:value.className,role:value.getAttribute('role'),label:value.getAttribute('aria-label'),
    placeholders:li.querySelectorAll('.sp-placeholder-value').length,raw:li.querySelector('.sp-raw-value')?.textContent??null,
    htmlElements:value.querySelectorAll('b,img,script').length};
},{index,key});
const unchanged=async(page,name)=>{
  assert.equal(await page.evaluate(()=>JSON.stringify(window.emptyTextPreview.data)===window.before),true);
  assert.deepEqual(await page.evaluate(()=>window.emptyTextPreview.data.WFWorkflowActions),manifest.cases[name].actions);
  assert.deepEqual(await page.locator('#preview .card[data-action-index]').evaluateAll(nodes=>nodes.map(n=>+n.dataset.actionIndex)),Array.from({length:manifest.cases[name].actionCount},(_,i)=>i));
};
function referenceEdges(actions){
  const rows=[];
  function visit(value,index){
    if(!value||typeof value!=='object')return;
    if(value.Type==='ActionOutput'&&typeof value.OutputUUID==='string')rows.push({index,uuid:value.OutputUUID});
    for(const child of Object.values(value))visit(child,index);
  }
  actions.forEach((a,i)=>visit(a.WFWorkflowActionParameters,i));return rows;
}
const checkReferences=async(page,name,index,uuid)=>{
  const expected=referenceEdges(manifest.cases[name].actions).map(x=>x.index+':'+x.uuid).sort();
  const actual=await page.locator('#preview .card[data-action-index] .sp-variable-value[href^="#action-"]').evaluateAll(nodes=>nodes.map(n=>n.closest('.card[data-action-index]').dataset.actionIndex+':'+n.getAttribute('href').slice(8)).sort());
  assert.deepEqual(actual,expected);
  const ref=page.locator('#preview .card[data-action-index="'+index+'"] .sp-variable-value[href="#action-'+uuid+'"]');
  assert.equal(await ref.count(),1);await ref.click();
  const target=manifest.cases[name].actions.findIndex(a=>a.WFWorkflowActionParameters?.UUID===uuid);
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-action-index')),String(target));
  return {edges:expected.length,clickedSourceIndex:index,focusedProducerIndex:target};
};
const cases=[
 ['original-shortcuts/empty-title-is-an-authored-value',async(page,record)=>{
    await page.evaluate(()=>document.documentElement.dir='rtl');
    record.title=await row(page,1,'title');
    record.sourceValue=manifest.cases.shortcuts.actions[1].WFWorkflowActionParameters.title;
    await page.screenshot({path:resolve(output,'shortcuts-empty-title.png'),fullPage:true});
    assert.equal(record.sourceValue,'');
    assert.equal(record.title.text,'""');
    assert.equal(record.title.placeholders,0);
    assert.equal(record.title.role,'img');
    assert.equal(record.title.label,'Empty text');
    const uuid=manifest.cases.shortcuts.actions[0].WFWorkflowActionParameters.UUID;
    record.references=await checkReferences(page,'shortcuts',1,uuid);
    await unchanged(page,'shortcuts');
 }],
 ['synthetic/empty-text-forms-and-absent-values-remain-distinct',async(page,record)=>{
    await page.evaluate(()=>{
      const value=structuredClone(window.original);
      value.WFWorkflowActions=[{WFWorkflowActionIdentifier:'example.synthetic.empty-text-values',WFWorkflowActionParameters:{
        EmptyRaw:'',EmptyToken:{WFSerializationType:'WFTextTokenString',Value:{string:''}},
        EmptyAttachments:{WFSerializationType:'WFTextTokenString',Value:{string:'',attachmentsByRange:{}}},
        Absent:undefined,NullValue:null,Zero:0,Flag:false,Literal:'<b>שלום 🙂</b> &amp;'
      }}];
      window.replace(value);window.controlBefore=JSON.stringify(value);
    });
    record.empty=[];
    for(const key of ['EmptyRaw','EmptyToken','EmptyAttachments']){
      const value=await row(page,0,key);record.empty.push({key,...value});
      assert.equal(value.text,'""');assert.equal(value.placeholders,0);assert.equal(value.role,'img');assert.equal(value.label,'Empty text');
    }
    for(const key of ['Absent','NullValue']){const value=await row(page,0,key);assert.equal(value.text,key);assert.equal(value.placeholders,1);}
    assert.equal((await row(page,0,'Zero')).text,'0');
    assert.equal((await row(page,0,'Flag')).label,'False');
    const literal=await row(page,0,'Literal');assert.equal(literal.text,'<b>שלום 🙂</b> &amp;');assert.equal(literal.htmlElements,0);
    assert.equal(await page.evaluate(()=>JSON.stringify(window.emptyTextPreview.data)===window.controlBefore&&Object.hasOwn(window.emptyTextPreview.data.WFWorkflowActions[0].WFWorkflowActionParameters,'Absent')),true);
 }],
 ['synthetic/unknown-empty-envelopes-retain-all-fields',async(page,record)=>{
    const values={Future:{WFSerializationType:'FutureSerialization',Value:{string:''}},
      Extended:{WFSerializationType:'WFTextTokenString',Value:{string:''},Opaque:{keep:false}},
      ExtendedPayload:{WFSerializationType:'WFTextTokenString',Value:{string:'',Opaque:0}},
      MalformedAttachments:{WFSerializationType:'WFTextTokenString',Value:{string:'',attachmentsByRange:{'{0,1}':{Type:'Variable',VariableName:'x'}}}}};
    await page.evaluate(values=>{const value=structuredClone(window.original);value.WFWorkflowActions=[{WFWorkflowActionIdentifier:'example.synthetic.empty-text-opaque',WFWorkflowActionParameters:values}];window.replace(value);window.controlBefore=JSON.stringify(value);},values);
    record.opaque=[];
    for(const [key,value]of Object.entries(values)){
      const actual=await row(page,0,key);assert.deepEqual(JSON.parse(actual.raw),value);assert.equal(actual.label,null);record.opaque.push({key,rawSHA256:sha(Buffer.from(actual.raw))});
    }
    assert.equal(await page.evaluate(()=>JSON.stringify(window.emptyTextPreview.data)===window.controlBefore),true);
 }],
 ['original-freeform/shape-arrays-text-and-producer-links',async(page,record)=>{
    await page.evaluate(()=>window.load('freeform'));
    record.shape=await row(page,5,'shapes');assert.deepEqual(JSON.parse(record.shape.raw),{identifier:'triangle',value:'triangle'});
    record.emptyMedia=await row(page,4,'mediaItems');assert.deepEqual(JSON.parse(record.emptyMedia.raw),[]);
    record.text=await row(page,2,'string');assert.equal(record.text.text,'טקסט <&> 🙂');assert.equal(record.text.htmlElements,0);
    record.references=await checkReferences(page,'freeform',2,manifest.cases.freeform.actions[1].WFWorkflowActionParameters.UUID);
    await unchanged(page,'freeform');
 }],
 ['original-preview/decimal-false-pages-and-producer-links',async(page,record)=>{
    await page.evaluate(()=>window.load('preview'));
    record.width=await row(page,3,'width');assert.equal(record.width.text,'640.5');
    record.height=await row(page,3,'height');assert.equal(record.height.text,'480');
    record.clockwise=await row(page,4,'isClockwise');assert.equal(record.clockwise.label,'False');
    record.overwrite=await row(page,7,'overwriteIfExists');assert.equal(record.overwrite.label,'False');
    record.pages=await row(page,8,'pages');assert.deepEqual(JSON.parse(record.pages.raw),['1','3']);
    record.references=await checkReferences(page,'preview',3,manifest.cases.preview.actions[2].WFWorkflowActionParameters.UUID);
    await unchanged(page,'preview');
 }],
];
const selected=process.env.PREVIEW_CASES?JSON.parse(process.env.PREVIEW_CASES):cases.map(([name])=>name);
assert.ok(selected.length&&new Set(selected).size===selected.length&&selected.every(name=>cases.some(([n])=>n===name)));
result.selectedCases=selected;
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
  result.browserVersion=browser.version();
  for(const [name,run]of cases.filter(([name])=>selected.includes(name))){
    const record={name,startedUTC:new Date().toISOString(),status:'INCOMPLETE'};result.cases.push(record);
    const context=await browser.newContext({viewport:{width:name.startsWith('original-shortcuts/')?390:900,height:900}});
    const page=await context.newPage();page.setDefaultTimeout(5000);
    page.on('pageerror',error=>result.pageErrors.push({case:name,message:error.message}));
    try{await page.goto(url);await page.waitForFunction(()=>window.ready);await run(page,record);record.status='PASS';}
    catch(error){record.status='FAIL';record.error=error.stack;}
    finally{record.completedUTC=new Date().toISOString();await context.close();}
  }
  result.status=result.cases.every(x=>x.status==='PASS')&&!result.pageErrors.length?'PASS':'FAIL';
}catch(error){result.status='FAIL';result.error=error.stack;}
finally{
  if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
  for(const pin of filePins)assert.equal(sha(readFileSync(pin.path)),pin.sha256);
  for(const [name,fixture]of Object.entries(manifest.cases))assert.equal(sha(readFileSync(resolve(fixtureRoot,name+'.shortcut'))),fixture.shortcutSHA256);
  result.completedUTC=new Date().toISOString();await writeFile(resolve(output,'result.original.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({status:result.status,cases:result.cases.map(({name,status,error})=>({name,status,error})),pageErrors:result.pageErrors,resultSHA256:sha(readFileSync(resolve(output,'result.original.json')))}));
  if(result.status!=='PASS')process.exitCode=1;
}
