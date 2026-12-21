import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync,realpathSync} from 'node:fs';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=resolve(process.env.PREVIEW_SOURCE??process.cwd());
const output=resolve(process.env.PREVIEW_EVIDENCE??'panel-navigation-evidence');
await mkdir(output);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const paths=['src/panel-navigation.ts','src/render.ts','src/reference-panel.ts','src/style.css',
'src/actions/if-otherwise.ts','src/action-layout.ts','src/reference-index.ts','src/variable-flow.ts',
'src/variable-flow-panel.ts','src/action-parameters.ts','src/action-outline.ts','src/value.ts',
'src/main.ts','src/shortcut-input.ts','src/element.ts','package.json','yarn.lock','test/browser-panel-navigation.mjs'];
const hashes=()=>Object.fromEntries(paths.map(p=>[p,existsSync(resolve(root,p))?sha(readFileSync(resolve(root,p))):null]));
const result={schema:'preview-panel-navigation-browser/1',startedUTC:new Date().toISOString(),
sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
testSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),inputsBefore:hashes(),cases:[],pageErrors:[],status:'INCOMPLETE'};
const require=createRequire(resolve(root,'package.json'));
const {createServer}=await import(pathToFileURL(require.resolve('vite')).href);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const cacheDir=await mkdtemp(resolve(output,'vite-cache-'));
const server=await createServer({root,cacheDir,configFile:false,logLevel:'error',
resolve:{alias:{'~':resolve(root,'src')}},
plugins:[{name:'panel-test-host',configureServer(server){server.middlewares.use((req,res,next)=>{
 if(req.url!=='/__panel_navigation')return next();
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
 res.end('<!doctype html><html><body><form id="host-form"><div id="preview-a" style="position:relative;height:700px;overflow:auto"></div><div id="preview-b" style="position:relative;height:700px;overflow:auto"></div></form></body></html>');
});}}],server:{host:'127.0.0.1',port:0,fs:{allow:[root,realpathSync(resolve(root,'node_modules')),cacheDir]}}});
const name='עברית /~ "😀 <b>stored</b>';
const action=(id,parameters)=>({WFWorkflowActionIdentifier:'is.workflow.actions.'+id,WFWorkflowActionParameters:parameters});
const sample=()=>({WFWorkflowName:'Panel ownership',WFWorkflowTypes:[],WFWorkflowImportQuestions:[],
WFWorkflowActions:[action('setvariable',{WFVariableName:name,WFInput:'value'}),action('getvariable',{WFVariable:name})]});
const selector=key=>'#preview-'+key+' > .sp-container';
const rootNode=(page,key='a')=>page.locator(selector(key));
const variables=(page,key='a')=>page.locator(selector(key)+' > div > .sp-variables-container');
const variablesButton=(page,key='a')=>page.locator(selector(key)+' > div > .sp-show-variables');
const details=(page,key='a')=>page.locator(selector(key)+' > .sp-modal');
const detailsButton=(page,key='a')=>page.locator(selector(key)+' > .sp-open-details');
const create=(page,key='a',options={})=>page.evaluate(({key,value,options})=>window.makePreview(key,value,options),{key,value:sample(),options});
const keyActivate=async(page,target)=>{await target.focus();await page.keyboard.press('Enter');};
const openVariables=async(page,key='a',method='click')=>{
 const button=variablesButton(page,key);
 if(method==='keyboard')await keyActivate(page,button);else if(method==='touch')await button.tap();else await button.click();
 assert.equal(await button.getAttribute('aria-expanded'),'true');
};
const exactEntry=(page,key='a')=>variables(page,key).locator('.sp-variable-flow-variable').first();
const openUse=async(page,key='a',method='click')=>{
 const entry=exactEntry(page,key),summary=entry.locator(':scope > summary');
 if(!await entry.evaluate(e=>e.open)){if(method==='keyboard')await keyActivate(page,summary);else if(method==='touch')await summary.tap();else await summary.click();}
 const use=entry.locator('.sp-variable-flow-use').first();
 if(!await use.evaluate(e=>e.open)){const s=use.locator(':scope > summary');if(method==='keyboard')await keyActivate(page,s);else if(method==='touch')await s.tap();else await s.click();}
 return use;
};
const observe=page=>page.evaluate(()=>[...document.querySelectorAll('.sp-show-variables,.sp-open-details,.sp-variables-container,.sp-modal,.sp-variable-flow-variable > summary')].map(e=>{
 const r=e.getBoundingClientRect(),x=Math.max(0,Math.min(innerWidth-1,r.x+r.width/2)),y=Math.max(0,Math.min(innerHeight-1,r.y+r.height/2)),hit=document.elementFromPoint(x,y);
 return {class:e.className,tag:e.tagName,owner:e.closest('.sp-container')?.parentElement?.id,display:getComputedStyle(e).display,
 rect:{x:r.x,y:r.y,width:r.width,height:r.height},zIndex:getComputedStyle(e).zIndex,
 hit:{tag:hit?.tagName,class:hit?.className,owner:hit?.closest('.sp-container')?.parentElement?.id},expanded:e.getAttribute('aria-expanded')};
}));
const preserve=async page=>{
 const states=await page.evaluate(()=>Object.keys(window.previews).map(key=>({
 key,identity:window.previews[key].data===window.inputs[key],same:JSON.stringify(window.inputs[key])===window.before[key],
 indices:[...document.querySelectorAll('#preview-'+key+' > .sp-container .card[data-action-index]')].filter(e=>e.closest('.sp-container')===document.querySelector('#preview-'+key+' > .sp-container')).map(e=>+e.dataset.actionIndex),
 expected:window.inputs[key].WFWorkflowActions.map((_,i)=>i)})));
 for(const state of states){assert.equal(state.identity,true);assert.equal(state.same,true);assert.deepEqual(state.indices,state.expected);}
 assert.equal(await page.evaluate(()=>window.submissions),0);
 return states;
};
const active=page=>page.evaluate(()=>({index:document.activeElement?.getAttribute('data-action-index'),class:document.activeElement?.className,
owner:document.activeElement?.closest('.sp-container')?.parentElement?.id}));
const nested=page=>page.evaluate(value=>{const target=document.createElement('div');target.id='preview-inner';document.querySelector('#preview-a > .sp-container').prepend(target);window.makePreview('inner',value);},sample());
const cases=[
 ['pointer/nested-hebrew-summary-and-exact-source',async(page,record)=>{
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>document.documentElement.dir='rtl');
  await create(page);await openVariables(page,'a','keyboard');const outer=await openUse(page);
  assert.equal(await variables(page).locator('.sp-variable-flow b,img,svg').count(),0);
  await nested(page);await openVariables(page,'inner','keyboard');
  record.beforeInnerPointer=await observe(page);await page.screenshot({path:resolve(output,'nested-before-pointer.png')});
  const inner=await openUse(page,'inner');
  const width=await variables(page,'inner').evaluate(e=>({scroll:e.scrollWidth,client:e.clientWidth}));
  record.width=width;assert.ok(width.scroll<=width.client+1);
  await inner.locator('[data-variable-flow-role="use"]').click();
  record.innerFocus=await active(page);assert.equal(record.innerFocus.index,'1');assert.equal(record.innerFocus.owner,'preview-inner');
  assert.equal(await variablesButton(page,'a').getAttribute('aria-expanded'),'true');
  assert.equal(await variablesButton(page,'inner').getAttribute('aria-expanded'),'false');
  // Existing independently nested keyboard navigation remains valid.
  await openVariables(page,'inner','keyboard');
  await keyActivate(page,outer.locator('[data-variable-flow-role="use"]'));
  record.outerFocus=await active(page);assert.equal(record.outerFocus.index,'1');assert.equal(record.outerFocus.owner,'preview-a');
  assert.equal(await variablesButton(page,'inner').getAttribute('aria-expanded'),'true');
 }],
 ['close/variables-escape-restores-own-opener',async(page,record)=>{
  await create(page);await create(page,'b');await openVariables(page,'b','keyboard');await openVariables(page,'a','keyboard');
  await keyActivate(page,exactEntry(page).locator(':scope > summary'));
  await page.keyboard.press('Escape');
  record.focus=await active(page);record.expanded=await variablesButton(page).getAttribute('aria-expanded');
  assert.equal(record.expanded,'false');assert.equal(await variables(page).isVisible(),false);
  assert.equal(record.focus.owner,'preview-a');assert.match(record.focus.class,/sp-show-variables/);
  assert.equal(await variablesButton(page,'b').getAttribute('aria-expanded'),'true');
 }],
 ['control/details-close-keeps-other-owner-state',async(page,record)=>{
  await create(page);await create(page,'b');await openVariables(page,'b','keyboard');
  await detailsButton(page).click();assert.equal(await details(page).isVisible(),true);
  await details(page).locator('.sp-close-details').click();
  record.focus=await active(page);assert.equal(record.focus.owner,'preview-a');assert.match(record.focus.class,/sp-open-details/);
  assert.equal(await detailsButton(page).getAttribute('aria-expanded'),'false');
  assert.equal(await variablesButton(page,'b').getAttribute('aria-expanded'),'true');
 }],

 ['pointer/nested-openers-have-own-anchor-and-controls',async(page,record)=>{
  await page.setViewportSize({width:390,height:844});await create(page);await nested(page);
  const outer=await variablesButton(page).boundingBox(),inner=await variablesButton(page,'inner').boundingBox();
  record.rectangles={outer,inner};assert.ok(inner.y>=outer.y+outer.height,'Embedded opener must have its own reserved control space');
  await openVariables(page,'inner');await variables(page,'inner').locator('.sp-close-variables').click();
  assert.equal(await variablesButton(page,'inner').getAttribute('aria-expanded'),'false');
  await openVariables(page);await variables(page).locator('.sp-close-variables').click();
  const links=await page.locator('[aria-controls^="sp-panel-"]').evaluateAll(nodes=>nodes.map(e=>({id:e.getAttribute('aria-controls'),owner:e.closest('.sp-container').parentElement.id,
   targetOwner:document.getElementById(e.getAttribute('aria-controls'))?.closest('.sp-container')?.parentElement.id})));
  record.links=links;assert.equal(new Set(links.map(e=>e.id)).size,4);assert.ok(links.every(e=>e.owner===e.targetOwner));
 }],
 ['touch/nested-variables-source-and-close',async(page,record)=>{
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>document.documentElement.dir='rtl');
  await create(page);await nested(page);await openVariables(page,'inner','touch');
  const row=await openUse(page,'inner','touch');await row.locator('[data-variable-flow-role="write"]').tap();
  record.focus=await active(page);assert.equal(record.focus.owner,'preview-inner');assert.equal(record.focus.index,'0');
  assert.equal(await variablesButton(page,'inner').getAttribute('aria-expanded'),'false');
  await openVariables(page,'inner','touch');await variables(page,'inner').locator('.sp-close-variables').tap();
  assert.equal(await variables(page,'inner').isVisible(),false);assert.equal((await active(page)).owner,'preview-inner');
  assert.equal(await variablesButton(page).getAttribute('aria-expanded'),'false');
 }],
 ['close/pointer-close-preserves-expanded-read-only-state',async(page,record)=>{
  await create(page);await openVariables(page);const row=await openUse(page);
  await variables(page).locator('.sp-close-variables').click();
  record.closedFocus=await active(page);assert.match(record.closedFocus.class,/sp-show-variables/);
  assert.equal(await variables(page).getAttribute('aria-hidden'),'true');
  await openVariables(page);assert.equal(await exactEntry(page).evaluate(e=>e.open),true);assert.equal(await row.evaluate(e=>e.open),true);
  assert.equal(await variables(page).getAttribute('aria-hidden'),'false');
  await variables(page).locator('.sp-close-variables').click();
 }],
 ['keyboard/space-tab-escape-returns-own-opener',async(page,record)=>{
  await create(page);await variablesButton(page).focus();await page.keyboard.press('Space');
  assert.equal(await variablesButton(page).getAttribute('aria-expanded'),'true');
  assert.match((await active(page)).class,/sp-close-variables/);
  await page.keyboard.press('Tab');
  record.tabInside=await variables(page).evaluate(e=>e.contains(document.activeElement));assert.equal(record.tabInside,true);
  await page.keyboard.press('Escape');record.focus=await active(page);
  assert.match(record.focus.class,/sp-show-variables/);assert.equal(await variablesButton(page).getAttribute('aria-expanded'),'false');
 }],
 ['keyboard/cancelled-escape-and-nearest-nested-owner',async(page,record)=>{
  await create(page);await openVariables(page,'a','keyboard');await nested(page);await openVariables(page,'inner','keyboard');
  const summary=exactEntry(page,'inner').locator(':scope > summary');await summary.focus();
  // A host control may consume Escape; the subsequent actual keypress must honor it.
  await summary.evaluate(e=>e.addEventListener('keydown',event=>{if(event.key==='Escape')event.preventDefault();},{once:true}));
  await page.keyboard.press('Escape');assert.equal(await variablesButton(page,'inner').getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Escape');
  record.focus=await active(page);assert.equal(record.focus.owner,'preview-inner');assert.match(record.focus.class,/sp-show-variables/);
  assert.equal(await variablesButton(page,'inner').getAttribute('aria-expanded'),'false');
  assert.equal(await variablesButton(page).getAttribute('aria-expanded'),'true');
 }],
 ['navigation/details-retains-exact-instance-and-index',async(page,record)=>{
  await create(page);await create(page,'b');await openVariables(page,'a','keyboard');
  await detailsButton(page,'b').click();const entry=details(page,'b').locator('.sp-reference-entry').first();await entry.locator(':scope > summary').click();
  await entry.locator('[data-reference-role="source"][data-reference-action="1"]').click();
  record.focus=await active(page);assert.equal(record.focus.owner,'preview-b');assert.equal(record.focus.index,'1');
  assert.equal(await detailsButton(page,'b').getAttribute('aria-expanded'),'false');
  assert.equal(await details(page,'b').getAttribute('aria-hidden'),'true');
  assert.equal(await variablesButton(page).getAttribute('aria-expanded'),'true');
 }],
 ['navigation/ambiguous-original-index-does-not-close-panel',async(page,record)=>{
  await create(page);await openVariables(page);const row=await openUse(page);
  await page.evaluate(()=>{const root=document.querySelector('#preview-a > .sp-container');const clone=root.querySelector('.card[data-action-index="1"]').cloneNode(true);clone.id='test-ambiguous-card';root.append(clone);});
  await row.locator('[data-variable-flow-role="use"]').click();
  record.focus=await active(page);assert.equal(record.focus.index,null);assert.equal(await variablesButton(page).getAttribute('aria-expanded'),'true');
  assert.equal(await variables(page).getAttribute('aria-hidden'),'false');
  await page.evaluate(()=>document.getElementById('test-ambiguous-card').remove());
 }],
 ['lifecycle/re-render-replaces-panel-controls-without-stale-ownership',async(page,record)=>{
  await create(page);await openVariables(page);
  const before=await variablesButton(page).getAttribute('aria-controls');
  await page.evaluate(()=>{window.previousPanel=document.querySelector('#preview-a > .sp-container > div > .sp-variables-container');window.previews.a.preview();});
  const after=await variablesButton(page).getAttribute('aria-controls');assert.notEqual(after,before);
  assert.equal(await page.evaluate(()=>window.previousPanel.isConnected),false);
  await openVariables(page);await variables(page).locator('.sp-close-variables').click();
  record.controls={before,after};assert.equal(await variablesButton(page).getAttribute('aria-expanded'),'false');
 }],
 ['ownership/reparented-close-control-cannot-close-another-instance',async(page,record)=>{
  await create(page);await create(page,'b');await openVariables(page,'a','keyboard');await openVariables(page,'b','keyboard');
  await page.evaluate(()=>{const button=document.querySelector('#preview-a .sp-close-variables');window.oldCloseParent=button.parentElement;button.dataset.testMoved='true';document.querySelector('#preview-b .sp-panel-controls').append(button);});
  await variables(page,'b').locator('[data-test-moved="true"]').click();
  record.states=[await variablesButton(page).getAttribute('aria-expanded'),await variablesButton(page,'b').getAttribute('aria-expanded')];
  assert.deepEqual(record.states,['true','true']);
  await page.evaluate(()=>{const button=document.querySelector('[data-test-moved="true"]');window.oldCloseParent.append(button);delete button.dataset.testMoved;});
 }],
 ['details/nested-pointer-tabs-and-scoped-escape',async(page,record)=>{
  await create(page);await nested(page);
  await keyActivate(page,detailsButton(page));await keyActivate(page,detailsButton(page,'inner'));
  const inner=details(page,'inner'),outer=details(page);
  const setup=inner.locator('.segmented a').filter({hasText:'Setup'});await setup.click();
  assert.equal(await inner.locator('.tab.tab-active').getAttribute('id'),(await setup.getAttribute('href')).slice(1));
  await page.keyboard.press('Escape');
  record.focus=await active(page);assert.equal(record.focus.owner,'preview-inner');assert.match(record.focus.class,/sp-open-details/);
  assert.equal(await detailsButton(page,'inner').getAttribute('aria-expanded'),'false');
  assert.equal(await detailsButton(page).getAttribute('aria-expanded'),'true');
  await keyActivate(page,outer.locator('.sp-close-details'));
  assert.equal(await detailsButton(page).getAttribute('aria-expanded'),'false');
 }],
 ['control/disabled-panels-and-host-form-preserve-data',async(page,record)=>{
  await create(page,'a',{meta:false,variables:false});assert.equal(await rootNode(page).locator('[data-sp-panel-kind]').count(),0);
  assert.equal(await rootNode(page).evaluate(e=>e.classList.contains('sp-panel-anchor')),false);
  await create(page,'b',{meta:false,variables:true});assert.equal(await detailsButton(page,'b').count(),0);
  await openVariables(page,'b');await variables(page,'b').locator('.sp-close-variables').click();
  await create(page,'a',{meta:true,variables:false});assert.equal(await variablesButton(page).count(),0);
  await detailsButton(page).click();await details(page).locator('.sp-close-details').click();
  record.states=await preserve(page);
 }],
];
const selected=process.env.PREVIEW_CASE_FILTER?cases.filter(([id])=>process.env.PREVIEW_CASE_FILTER.split(',').some(prefix=>id.startsWith(prefix))):cases;
if(!selected.length)throw new Error('No selected cases');
let browser;
try{
 await server.listen();browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});result.browserVersion=browser.version();
 const url='http://127.0.0.1:'+server.httpServer.address().port+'/__panel_navigation';
 const warmup=await browser.newPage();await warmup.goto(url);await warmup.evaluate(async()=>{await import('/src/main.ts');});await warmup.waitForLoadState('networkidle');await warmup.close();
 for(const [id,exercise] of selected){
  const page=await browser.newPage({viewport:{width:1200,height:850},hasTouch:id.startsWith('touch/')});
  page.setDefaultTimeout(2400);const record={id,status:'INCOMPLETE'};
  page.on('pageerror',error=>result.pageErrors.push({id,message:error.message}));
  try{
   await page.goto(url);await page.evaluate(async()=>{
    window.ShortcutPreview=(await import('/src/main.ts')).ShortcutPreview;window.previews={};window.inputs={};window.before={};window.submissions=0;
    window.makePreview=(key,value,options={})=>{window.inputs[key]=value;window.before[key]=JSON.stringify(value);
     window.previews[key]=new window.ShortcutPreview({selector:'#preview-'+key,data:value,header:true,meta:true,variables:true,...options});};
    document.getElementById('host-form').addEventListener('submit',e=>{e.preventDefault();window.submissions++;});
   });
   await exercise(page,record);record.preserved=await preserve(page);record.status='PASS';
  }catch(error){record.status='FAIL';record.error=String(error.stack??error);record.afterFailure=await observe(page);await page.screenshot({path:resolve(output,'failure-'+result.cases.length+'.png')});}
  finally{await page.close();result.cases.push(record);}
 }
 result.status=result.cases.every(c=>c.status==='PASS')&&!result.pageErrors.length?'PASS_ACTUAL_RENDERER':'FAIL_ACTUAL_RENDERER';
}catch(error){result.status='FAILED_HARNESS';result.error=String(error.stack??error);}
finally{
 if(browser)await browser.close();await server.close();await rm(cacheDir,{recursive:true,force:true});
 result.inputsAfter=hashes();result.inputsUnchanged=JSON.stringify(result.inputsBefore)===JSON.stringify(result.inputsAfter);
 if(!result.inputsUnchanged)result.status='FAIL_INPUT_MUTATED';result.finishedUTC=new Date().toISOString();
 await writeFile(resolve(output,'result.original.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({status:result.status,inputsUnchanged:result.inputsUnchanged,cases:result.cases.map(c=>({id:c.id,status:c.status,error:c.error?.split('\n')[0]})),pageErrors:result.pageErrors}));
 if(result.status!=='PASS_ACTUAL_RENDERER')process.exitCode=1;
}
