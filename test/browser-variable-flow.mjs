import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, existsSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'variable-flow-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const paths = ['src/variable-flow.ts','src/variable-flow-panel.ts','src/render.ts','src/style.css',
    'src/actions/if-otherwise.ts','src/action-layout.ts','src/reference-index.ts','src/reference-panel.ts',
    'src/main.ts','src/shortcut-input.ts','test/browser-variable-flow.mjs'];
const hashes = () => Object.fromEntries(paths.map(p => [p, existsSync(resolve(root,p)) ? sha(readFileSync(resolve(root,p))) : null]));
const result = {schema:'preview-variable-flow-browser/1',startedUTC:new Date().toISOString(),
    sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
    testSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),inputsBefore:hashes(),cases:[],pageErrors:[],status:'INCOMPLETE'};
const require = createRequire(resolve(root,'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE);
const cacheDir = await mkdtemp(resolve(tmpdir(),'preview-variable-flow-'));
const server = await createServer({root,cacheDir,configFile:false,logLevel:'error',
    resolve:{alias:{'~':resolve(root,'src')}},
    plugins:[{name:'variable-flow-test-host',configureServer(server){server.middlewares.use((req,res,next)=>{
        if(req.url!=='/__variable_flow')return next();
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
        res.end('<!doctype html><html><body><form id="host-form"><div id="preview-a" style="position:relative;height:700px;overflow:auto"></div><div id="preview-b" style="position:relative;height:700px;overflow:auto"></div></form></body></html>');
    });}}],
    server:{host:'127.0.0.1',port:0,fs:{allow:[root,realpathSync(resolve(root,'node_modules')),cacheDir]}}});

const action = (name,params={}) => ({WFWorkflowActionIdentifier:name.startsWith('example.') ? name : 'is.workflow.actions.'+name,WFWorkflowActionParameters:params});
const variable = name => ({WFSerializationType:'WFTextTokenAttachment',Value:{Type:'Variable',VariableName:name}});
const set = (name,input='value') => action('setvariable',{WFVariableName:name,WFInput:input});
const add = (name,input='more') => action('appendvariable',{WFVariableName:name,WFInput:input});
const read = name => action('getvariable',{WFVariable:name});
const control = (name,id,mode,extra={}) => action(name,{GroupingIdentifier:id,WFControlFlowMode:mode,...extra});
const condition = (id,mode) => control('conditional',id,mode,{WFCondition:100,WFInput:'input'});
const menu = (id,mode,title) => control('choosefrommenu',id,mode,{WFMenuItems:['First','Second','Third'],WFMenuItemTitle:title ?? '',WFMenuPrompt:'Choose'});
const loop = (id,mode) => control('repeat.count',id,mode,{WFRepeatCount:3});
const each = (id,mode) => control('repeat.each',id,mode,{WFInput:['first','second']});
const data = actions => ({WFWorkflowName:'Variable flow',WFWorkflowTypes:[],WFWorkflowImportQuestions:[],WFWorkflowActions:actions});
const rootSelector = key => '#preview-'+key+' > .sp-container';
const panel = (page,key='a') => page.locator(rootSelector(key)+' > div > .sp-variables-container > .sp-variable-flow');
const create = (page,value,key='a',options={}) => page.evaluate(({value,key,options})=>window.makePreview(key,value,options),{value,key,options});
const open = async(page,key='a') => {
    const button=page.locator(rootSelector(key)+' > div > .sp-show-variables');
    await button.focus();await page.keyboard.press('Enter');
    assert.equal(await button.getAttribute('aria-expanded'),'true');
};
const named = async(page,name,key='a',keyboard=false) => {
    const entries=panel(page,key).locator(':scope > .sp-variable-flow-variable');
    const index=await entries.evaluateAll((nodes,name)=>nodes.findIndex(n=>n.dataset.variableFlowName===name),name);
    assert.ok(index>=0,'Exact named-variable entry must exist: '+JSON.stringify(name));
    const entry=entries.nth(index);
    if(!await entry.evaluate(el=>el.open)){const summary=entry.locator(':scope > summary');
        if(keyboard){await summary.focus();await page.keyboard.press('Enter');}else await summary.click();}
    await entry.locator('.sp-variable-flow-use').first().waitFor({state:'attached'});
    return entry;
};
const use = async(page,name,index,path,key='a',keyboard=false) => {
    const entry=await named(page,name,key,keyboard);
    const rows=entry.locator('.sp-variable-flow-use');
    const found=await rows.evaluateAll((nodes,query)=>nodes.findIndex(n=>
        Number(n.dataset.variableUseIndex)===query.index && (query.path===undefined||n.dataset.variableUsePath===query.path)),{index,path});
    assert.ok(found>=0,'Exact use must exist: '+name+' @ '+index+' '+path);
    const row=rows.nth(found);
    if(!await row.evaluate(el=>el.open)){const summary=row.locator(':scope > summary');
        if(keyboard){await summary.focus();await page.keyboard.press('Enter');}else await summary.click();}
    await row.locator(':scope > .sp-variable-flow-use-body').waitFor({state:'attached'});
    return row;
};
const observation = async row => row.evaluate(el=>({
    status:el.dataset.variableAnalysisStatus,
    writes:[...el.querySelectorAll('[data-variable-flow-role="write"]')].map(n=>Number(n.dataset.variableFlowAction)),
    unknown:[...el.querySelectorAll('[data-variable-flow-role="unknown-write"]')].map(n=>Number(n.dataset.variableFlowAction)),
    unassigned:el.dataset.variableMayHaveNoWrite==='unknown'?null:el.dataset.variableMayHaveNoWrite==='true',
    loop:el.dataset.variableLoopCarried==='true',
}));
const expect = async(page,name,index,writes,{path,unknown=[],unassigned=false,loop=false,key='a'}={}) => {
    const row=await use(page,name,index,path,key),actual=await observation(row);
    assert.deepEqual(actual,{status:'modeled',writes,unknown,unassigned,loop});return actual;
};
const preserve = async page => {
    const states=await page.evaluate(()=>Object.keys(window.previews).map(key=>({
        identity:window.previews[key].data===window.inputs[key],same:JSON.stringify(window.inputs[key])===window.before[key],
        indices:[...document.querySelectorAll('#preview-'+key+' > .sp-container .card[data-action-index]')]
            .filter(e=>e.closest('.sp-container')===document.querySelector('#preview-'+key+' > .sp-container')).map(e=>+e.dataset.actionIndex),
        expected:window.inputs[key].WFWorkflowActions.map((_,i)=>i)})));
    for(const state of states){assert.equal(state.identity,true);assert.equal(state.same,true);assert.deepEqual(state.indices,state.expected);}
    assert.equal(await page.evaluate(()=>window.submissions),0);
};
const cases=[
 ['flow/sequential-last-write-and-input-before-same-action-write',async(page,record)=>{
    await create(page,data([set('count'),read('count'),set('count',variable('count')),read('count'),add('count'),read('count')]));
    await open(page);
    record.originalInventory=await page.locator(rootSelector('a')+' > div > .sp-variables-container .sp-reference-entry[data-reference-kind="named"]').count();
    record.actualCards=await page.locator(rootSelector('a')+' .card[data-action-index]').count();
    assert.equal(record.originalInventory,1);assert.equal(record.actualCards,6);
    assert.equal(await panel(page).count(),1,'Variables must expose the missing per-use write-flow explorer');
    record.uses=[];
    for(const [index,writes] of [[1,[0]],[2,[0]],[3,[2]],[5,[4]]])record.uses.push(await expect(page,'count',index,writes));
    assert.match(await (await use(page,'count',5)).textContent(),/Add/);
    assert.match(await panel(page).textContent(),/last write/);
 }],
 ['flow/if-else-joins-without-cross-branch-contamination',async(page,record)=>{
    await create(page,data([set('x'),condition('if-1',0),set('x'),condition('if-1',1),add('x',variable('x')),condition('if-1',2),read('x')]));
    await open(page);record.falseBranch=await expect(page,'x',4,[0]);record.join=await expect(page,'x',6,[2,4]);
    record.groupButtons=await (await use(page,'x',4)).locator('[data-variable-flow-role="group"]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.variableFlowAction)));
    assert.deepEqual(record.groupButtons,[1,3]);
 }],
 ['flow/if-without-otherwise-retains-unassigned-and-prior-paths',async(page,record)=>{
    await create(page,data([condition('if-2',0),set('x'),condition('if-2',2),read('x')]));
    await open(page);record.noEarlier=await expect(page,'x',3,[1],{unassigned:true});
    await create(page,data([set('x'),condition('if-3',0),set('x'),condition('if-3',2),read('x')]),'b');
    await open(page,'b');record.earlier=await expect(page,'x',4,[0,2],{key:'b'});
 }],
 ['flow/menu-branches-empty-choice-and-exact-join',async(page,record)=>{
    await create(page,data([set('x'),menu('menu',0),menu('menu',1,'First'),set('x'),menu('menu',1,'Second'),read('x'),set('x'),menu('menu',1,'Third'),menu('menu',2),read('x')]));
    await open(page);record.second=await expect(page,'x',5,[0]);record.join=await expect(page,'x',9,[0,3,6]);
    const row=await use(page,'x',5);assert.match(await row.textContent(),/Second/);
 }],
 ['flow/repeat-carried-write-zero-iteration-and-read-before-write',async(page,record)=>{
    await create(page,data([set('x'),loop('repeat',0),read('x'),set('x',variable('x')),loop('repeat',2),read('x')]));
    await open(page);record.inside=await expect(page,'x',2,[0,3],{loop:true});
    record.sameAction=await expect(page,'x',3,[0,3],{loop:true});
    record.after=await expect(page,'x',5,[0,3]);
 }],
 ['flow/nested-repeat-each-keeps-outer-branch-exit',async(page,record)=>{
    await create(page,data([set('x'),condition('outer',0),each('items',0),read('x'),set('x'),each('items',2),
        condition('outer',1),set('x'),condition('outer',2),read('x')]));
    await open(page);record.inside=await expect(page,'x',3,[0,4],{loop:true});
    record.after=await expect(page,'x',9,[0,4,7]);
    await create(page,data([each('zero',0),set('z'),each('zero',2),read('z')]),'b');
    await open(page,'b');record.noPrior=await expect(page,'z',3,[1],{unassigned:true,key:'b'});
 }],
 ['flow/exact-names-and-use-before-future-write',async(page,record)=>{
    await create(page,data([read('x'),set('x'),set('X'),set('é'),set('e\u0301'),read('X'),read('é'),read('e\u0301')]));
    await open(page);record.before=await expect(page,'x',0,[],{unassigned:true});
    record.exact=[];for(const [name,index,write] of [['X',5,2],['é',6,3],['e\u0301',7,4]])record.exact.push(await expect(page,name,index,[write]));
    assert.equal(await panel(page).locator('.sp-variable-flow-variable').count(),4);
 }],
 ['flow/dynamic-write-target-and-opaque-values-remain-unknown',async(page,record)=>{
    await create(page,data([set('x'),set(variable('target')),read('x'),action('number',{WFNumberActionNumber:1,Plain:'x',
        Opaque:{WFSerializationType:'FutureEnvelope',Value:{Type:'Variable',VariableName:'opaque-only'}}})]));
    await open(page);record.x=await expect(page,'x',2,[0],{unknown:[1]});
    record.target=await expect(page,'target',1,[],{unassigned:true});
    assert.match(await (await use(page,'x',2)).textContent(),/dynamic|unknown/i);
    assert.equal(await panel(page).locator('[data-variable-flow-name="opaque-only"]').count(),0);
    assert.equal(await page.locator(rootSelector('a')+' > div > .sp-variables-container .sp-reference-uninspected').count(),1);
 }],
 ['flow/malformed-and-unsupported-groups-refuse-guessed-writes',async(page,record)=>{
    const specimens=[
        [set('x'),condition('orphan',2),read('x')],
        [set('x'),condition('double',0),condition('double',1),condition('double',1),condition('double',2),read('x')],
        [set('x'),action('example.future.group',{GroupingIdentifier:'future',WFControlFlowMode:0}),read('x')],
    ];
    record.specimens=[];
    for(const actions of specimens){
        await create(page,data(actions));await open(page);const row=await use(page,'x',actions.length-1);const actual=await observation(row);
        assert.equal(actual.status,'unavailable');assert.deepEqual(actual.writes,[]);assert.equal(actual.unassigned,null);
        assert.match(await row.textContent(),/review|unsupported|not analyzed/i);record.specimens.push(actual);
    }
 }],
 ['flow/repeated-paths-duplicate-uuids-and-two-preview-keyboard-navigation',async(page,record)=>{
    const value=data([set('שם 😀'),action('number',{UUID:'same',WFNumberActionNumber:1,Nested:{'a/~':variable('שם 😀'),Again:variable('שם 😀')}}),set('other')]);
    value.WFWorkflowActions[0].WFWorkflowActionParameters.UUID='same';
    await create(page,value);await create(page,value,'b');await open(page);await open(page,'b');
    record.first=await expect(page,'שם 😀',1,[0],{path:'/Nested/a~1~0'});
    record.second=await expect(page,'שם 😀',1,[0],{path:'/Nested/Again'});
    const entry=await named(page,'שם 😀');assert.equal(await entry.locator('.sp-variable-flow-use').count(),2);
    const row=await use(page,'שם 😀',1,'/Nested/Again');await row.locator('[data-variable-flow-role="write"]').focus();await page.keyboard.press('Enter');
    record.focus=await page.evaluate(()=>({index:document.activeElement.dataset.actionIndex,root:document.activeElement.closest('.sp-container').parentElement.id}));
    assert.deepEqual(record.focus,{index:'0',root:'preview-a'});
    assert.equal(await page.locator(rootSelector('a')+' > div > .sp-show-variables').getAttribute('aria-expanded'),'false');
    assert.equal(await page.locator(rootSelector('b')+' > div > .sp-show-variables').getAttribute('aria-expanded'),'true');
    await open(page);assert.equal(await entry.evaluate(el=>el.open),true);assert.equal(await row.evaluate(el=>el.open),true);
 }],
 ['flow/hebrew-rtl-narrow-safe-labels-and-nested-root-navigation',async(page,record)=>{
    const name='עברית /~ "😀 <b>stored</b>';
    await page.setViewportSize({width:390,height:844});await page.evaluate(()=>document.documentElement.dir='rtl');
    const value=data([set(name),read(name)]);await create(page,value);await open(page);
    const row=await use(page,name,1,undefined,'a',true);assert.equal(await panel(page).locator('b,img,svg').count(),0);
    record.widths=await panel(page).evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
    assert.ok(record.widths.scroll<=record.widths.client+1,JSON.stringify(record.widths));
    await page.evaluate(value=>{const target=document.createElement('div');target.id='preview-inner';document.querySelector('#preview-a > .sp-container').prepend(target);window.makePreview('inner',value);},value);
    await open(page,'inner');await use(page,name,1,undefined,'inner',true);
    await row.locator('[data-variable-flow-role="use"]').focus();await page.keyboard.press('Enter');
    record.focus=await page.evaluate(()=>({index:document.activeElement.dataset.actionIndex,root:document.activeElement.closest('.sp-container').parentElement.id}));
    assert.deepEqual(record.focus,{index:'1',root:'preview-a'});
    assert.equal(await page.locator(rootSelector('inner')+' > div > .sp-show-variables').getAttribute('aria-expanded'),'true');
 }],
 ['flow/bounds-report-uninspected-work-and-lazy-use-pages',async(page,record)=>{
    record.analysis=await page.evaluate(async()=>{
        const {analyzeVariableFlow}=await import('/src/variable-flow.ts');
        const {createReferenceInventory}=await import('/src/render.ts');
        const {layoutActions}=await import('/src/action-layout.ts');
        const {actions}=await import('/src/actions.ts');
        const workflow=Array.from({length:4097},(_,i)=>({WFWorkflowActionIdentifier:'is.workflow.actions.getvariable',WFWorkflowActionParameters:{WFVariable:'x'}}));
        const original=JSON.stringify(workflow),inventory=createReferenceInventory(workflow);
        const result=analyzeVariableFlow(workflow,inventory,layoutActions(workflow,actions));
        return {diagnostics:result.diagnostics,status:result.entries[0].uses[0].status,omittedUses:result.omittedUses,
            firstCandidates:result.entries[0].uses[0].writeIndices,unchanged:original===JSON.stringify(workflow)};
    });
    assert.equal(record.analysis.status,'unavailable');assert.deepEqual(record.analysis.firstCandidates,[]);assert.equal(record.analysis.unchanged,true);
    assert.match(record.analysis.diagnostics.join(' '),/4096/);assert.ok(record.analysis.omittedUses>0);
    const values=[set('paged'),...Array.from({length:55},()=>read('paged'))];await create(page,data(values));await open(page);
    const entry=await named(page,'paged');assert.equal(await entry.locator('.sp-variable-flow-use').count(),50);
    const more=entry.locator(':scope > .sp-variable-flow-more');await more.focus();await page.keyboard.press('Enter');
    assert.equal(await entry.locator('.sp-variable-flow-use').count(),55);assert.equal(await more.count(),0);
    record.last=await expect(page,'paged',55,[0]);
 }],
 ['flow/delta-candidate-budget-and-variable-bounds-refuse-partial-results',async(page,record)=>{
    const start=menu('many',0);start.WFWorkflowActionParameters.WFMenuItems=Array.from({length:129},(_,i)=>'Choice '+i);
    const workflow=[start];
    for(let i=0;i<129;i++)workflow.push(menu('many',1,'Choice '+i),set('x'));
    workflow.push(menu('many',2),read('x'));
    await create(page,data(workflow));await open(page);const bounded=await use(page,'x',workflow.length-1);
    record.candidates=await observation(bounded);assert.equal(record.candidates.status,'limit');
    assert.deepEqual(record.candidates.writes,[]);assert.equal(record.candidates.unassigned,null);
    assert.match(await bounded.textContent(),/128/);
    await create(page,data(Array.from({length:129},(_,i)=>read('name-'+i))),'b');await open(page,'b');
    assert.equal(await panel(page,'b').locator('.sp-variable-flow-variable').count(),128);
    record.omitted=await panel(page,'b').locator(':scope > .sp-variable-flow-note').textContent();
    assert.match(record.omitted,/1 named variables and 1 uses are not analyzed/);
    record.budget=await page.evaluate(async()=>{
        const {analyzeVariableFlow}=await import('/src/variable-flow.ts');
        const {createReferenceInventory}=await import('/src/render.ts');
        const {layoutActions}=await import('/src/action-layout.ts');
        const {actions}=await import('/src/actions.ts');
        const workflow=Array.from({length:1000},()=>({WFWorkflowActionIdentifier:'is.workflow.actions.getvariable',WFWorkflowActionParameters:{WFVariable:'budget'}}));
        const analyzed=analyzeVariableFlow(workflow,createReferenceInventory(workflow),layoutActions(workflow,actions));
        const uses=analyzed.entries[0].uses;
        return {steps:analyzed.searchSteps,first:{status:uses[0].status,unassigned:uses[0].mayHaveNoWrite},
            last:{status:uses.at(-1).status,candidates:uses.at(-1).writeIndices,unassigned:uses.at(-1).mayHaveNoWrite},
            limited:uses.filter(use=>use.status==='limit').length};
    });
    assert.equal(record.budget.steps,200000);assert.deepEqual(record.budget.first,{status:'modeled',unassigned:true});
    assert.deepEqual(record.budget.last,{status:'limit',candidates:[],unassigned:null});assert.ok(record.budget.limited>0);
 }],
 ['control/variables-disabled-preserves-original-cards-and-data',async(page,record)=>{
    const value=data([set('original'),read('original')]);await create(page,value,'a',{variables:false});
    assert.equal(await panel(page).count(),0);assert.equal(await page.locator(rootSelector('a')+' .sp-show-variables').count(),0);
    assert.equal(await page.locator(rootSelector('a')+' .card[data-action-index]').count(),2);
    await create(page,value,'b');await open(page,'b');record.enabled=await expect(page,'original',1,[0],{key:'b'});
    assert.equal(await page.locator(rootSelector('b')+' > div > .sp-variables-container .sp-reference-inventory').count(),1);
 }],
];
const selected=process.env.PREVIEW_CASE_FILTER?cases.filter(([name])=>process.env.PREVIEW_CASE_FILTER.split(',').some(prefix=>name.startsWith(prefix))):cases;
if(!selected.length)throw new Error('No selected cases');
let browser;
try{
 await server.listen();browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});result.browserVersion=browser.version();
 const warmup=await browser.newPage();await warmup.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__variable_flow');
 await warmup.evaluate(async()=>{await import('/src/main.ts');});await warmup.waitForLoadState('networkidle');
 result.dependencyWarmup={completedUTC:new Date().toISOString(),url:warmup.url()};await warmup.close();
 for(const [id,exercise] of selected){
  const page=await browser.newPage({viewport:{width:1200,height:850}});page.setDefaultTimeout(2400);const record={id,status:'INCOMPLETE'};
  page.on('pageerror',error=>result.pageErrors.push({id,message:error.message}));
  try{
   await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__variable_flow');
   await page.evaluate(async()=>{
    window.ShortcutPreview=(await import('/src/main.ts')).ShortcutPreview;
    window.previews={};window.inputs={};window.before={};window.submissions=0;
    window.makePreview=(key,value,options={})=>{window.inputs[key]=value;window.before[key]=JSON.stringify(value);
        window.previews[key]=new window.ShortcutPreview({selector:'#preview-'+key,data:value,header:true,meta:true,variables:true,...options});};
    document.getElementById('host-form').addEventListener('submit',event=>{event.preventDefault();window.submissions++;});
   });
   await exercise(page,record);await preserve(page);record.status='PASS';
  }catch(error){record.status='FAIL';record.error=String(error.stack??error);}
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
