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
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'action-parameters-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const paths = ['src/action-parameters.ts','src/action-outline.ts','src/render.ts','src/style.css',
    'src/reference-index.ts','src/reference-panel.ts','src/shortcut-input.ts','test/browser-action-parameters.mjs'];
const hashes = () => Object.fromEntries(paths.map(p => [p, existsSync(resolve(root,p)) ? sha(readFileSync(resolve(root,p))) : null]));
const result = {schema:'preview-action-parameters-browser/1',startedUTC:new Date().toISOString(),
    sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
    testSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),inputsBefore:hashes(),cases:[],pageErrors:[],status:'INCOMPLETE'};
const require = createRequire(resolve(root,'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE);
const cacheDir = await mkdtemp(resolve(tmpdir(),'preview-action-parameters-'));
const server = await createServer({root,cacheDir,configFile:false,logLevel:'error',
    resolve:{alias:{'~':resolve(root,'src')}},
    plugins:[{name:'parameter-test-host',configureServer(server){server.middlewares.use((req,res,next)=>{
        if(req.url!=='/__parameters')return next();
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
        res.end('<!doctype html><html><body><form id="host-form"><div id="preview-a" style="position:relative;height:700px;overflow:auto"></div><div id="preview-b" style="position:relative;height:700px;overflow:auto"></div></form></body></html>');
    });}}],
    server:{host:'127.0.0.1',port:0,fs:{allow:[root,realpathSync(resolve(root,'node_modules')),cacheDir]}}});

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
const action = (name,n,params={}) => ({WFWorkflowActionIdentifier:name.includes('.') && !name.startsWith('repeat.') ? name : 'is.workflow.actions.'+name,
    WFWorkflowActionParameters:{UUID:id(n),...params}});
const data = actions => ({WFWorkflowName:'Parameter explorer',WFWorkflowTypes:[],WFWorkflowImportQuestions:[],WFWorkflowActions:actions});
const number = params => action('number',1,{WFNumberActionNumber:0,...params});
const reference = (uuid,label='source') => ({WFSerializationType:'WFTextTokenAttachment',Value:{Type:'ActionOutput',OutputUUID:uuid,OutputName:label}});
const prefix = index => '/WFWorkflowActions/'+index+'/WFWorkflowActionParameters';
const pointer = key => key.replace(/~/g,'~0').replace(/\//g,'~1');
const rootSelector = key => '#preview-'+key+' > .sp-container';
const panel = (page,key='a') => page.locator(rootSelector(key)+' > .sp-modal .sp-action-parameters').first();
const field = (page,path,key='a') => panel(page,key).locator('[data-parameter-path='+JSON.stringify(path)+']');
const leafText = (page,path,key='a') => field(page,path,key).evaluate(el=>el.querySelector(':scope > .sp-parameter-value')?.textContent);
const expand = async(page,path,key='a') => {const d=field(page,path,key).locator(':scope > details');assert.equal(await d.count(),1);if(!await d.evaluate(el=>el.open))await d.locator(':scope > summary').click();await d.locator(':scope > .sp-parameter-children').waitFor({state:'attached'});};
const create = (page,value,key='a',mode='') => page.evaluate(({value,key,mode})=>{
    if(mode==='deep-cycle'){
        const repeated={label:'same object'};
        const loop={value:7};loop.self=loop;
        const deep={};let cursor=deep;for(let i=0;i<50;i++){cursor.next={};cursor=cursor.next;}cursor.leaf='past bound';
        Object.assign(value.WFWorkflowActions[0].WFWorkflowActionParameters,{Cycle:loop,Repeated:[repeated,repeated],Deep:deep});
    }
    if(mode==='binary-date'){
        const bytes=new Uint8Array([99,0,255,128,13,10,195,169,88]);
        Object.assign(value.WFWorkflowActions[0].WFWorkflowActionParameters,{
            When:new Date('2026-12-05T00:00:00.000Z'),Bytes:new DataView(bytes.buffer,1,7),EmptyBytes:new Uint8Array(0),
            InvalidDate:new Date(NaN),LongBytes:new Uint8Array(80).fill(170),NegativeZero:-0});
    }
    window.makePreview(key,value);
},{value,key,mode});
const open = async(page,key='a') => {const button=page.locator(rootSelector(key)+' > .sp-open-details');await button.focus();await page.keyboard.press('Enter');};
const inspect = async(page,index,key='a') => {
    const button=page.locator(rootSelector(key)+' > .sp-modal [data-outline-inspect="'+index+'"]');
    assert.equal(await button.count(),1,'Parameters control must exist for original action index '+index);
    await button.focus();await page.keyboard.press('Enter');
    assert.equal(await panel(page,key).getAttribute('data-selected-action-index'),String(index));
};
const preserve = async page => {
    const states=await page.evaluate(()=>Object.keys(window.previews).map(key=>({
        identity:window.previews[key].data===window.inputs[key],
        same:window.fingerprint(window.inputs[key])===window.before[key],
        indices:[...document.querySelectorAll('#preview-'+key+' > .sp-container .card[data-action-index]')]
            .filter(e=>e.closest('.sp-container')===document.querySelector('#preview-'+key+' > .sp-container')).map(e=>+e.dataset.actionIndex),
        expected:window.inputs[key].WFWorkflowActions.map((_,i)=>i)})));
    for(const state of states){assert.equal(state.identity,true);assert.equal(state.same,true);assert.deepEqual(state.indices,state.expected);}
    assert.equal(await page.evaluate(()=>window.submissions),0);
};
const cases=[
 ['parameters/all-authored-specialized-fields-and-falsey-values',async(page,record)=>{
    const value=data([number({Empty:'',Flag:false,Nil:null,Zero:0,EmptyList:[],EmptyObject:{},'<img src=x onerror=alert(1)>':'<b>literal</b>'})]);
    await create(page,value);await open(page);await inspect(page,0);
    record.paths=await panel(page).locator('.sp-parameter-fields > .sp-parameter-node').evaluateAll(nodes=>nodes.map(n=>n.dataset.parameterPath));
    assert.deepEqual(record.paths,Object.keys(value.WFWorkflowActions[0].WFWorkflowActionParameters).map(k=>prefix(0)+'/'+pointer(k)));
    assert.equal(await leafText(page,prefix(0)+'/Empty'),'""');
    assert.equal(await leafText(page,prefix(0)+'/Flag'),'false');
    assert.equal(await leafText(page,prefix(0)+'/Nil'),'null');
    assert.equal(await leafText(page,prefix(0)+'/Zero'),'0');
    assert.match(await field(page,prefix(0)+'/EmptyList').textContent(),/0 items/);
    assert.match(await field(page,prefix(0)+'/EmptyObject').textContent(),/0 fields/);
    assert.equal(await panel(page).locator('img,b').count(),0);
    assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('sp-parameter-heading')),true);
 }],
 ['parameters/nested-collections-use-exact-escaped-paths',async(page,record)=>{
    const key='עברית/~"😀';await create(page,data([number({Nested:{[key]:[0,false,null,'',{label:'סוף'}]}})]));
    await open(page);await inspect(page,0);const base=prefix(0)+'/Nested';await expand(page,base);
    const arr=base+'/'+pointer(key);await expand(page,arr);await expand(page,arr+'/4');
    assert.equal(await leafText(page,arr+'/0'),'0');assert.equal(await leafText(page,arr+'/1'),'false');
    assert.equal(await leafText(page,arr+'/2'),'null');assert.equal(await leafText(page,arr+'/3'),'""');
    assert.equal(await leafText(page,arr+'/4/label'),'"סוף"');
    record.paths=await panel(page).locator('[data-parameter-path]').evaluateAll(nodes=>nodes.map(n=>n.dataset.parameterPath));
    assert.ok(record.paths.includes(arr+'/4/label'));
 }],
 ['parameters/opaque-envelopes-preserve-fields-without-reference-inference',async(page,record)=>{
    const opaque={WFSerializationType:'FutureEnvelope',Value:{Type:'ActionOutput',OutputUUID:id(9),Extra:false},Preserve:null};
    await create(page,data([number({Opaque:opaque})]));await open(page);await inspect(page,0);
    const path=prefix(0)+'/Opaque';await expand(page,path);await expand(page,path+'/Value');
    assert.equal(await leafText(page,path+'/Value/Extra'),'false');assert.equal(await leafText(page,path+'/Preserve'),'null');
    assert.equal(await panel(page).locator('[data-reference-role="producer"]').count(),0);
    record.text=await panel(page).textContent();assert.match(record.text,/FutureEnvelope/);assert.equal(await panel(page).locator('.sp-reference-uninspected').count(),1);
 }],
 ['parameters/dynamic-references-reuse-original-inventory-and-navigation',async(page,record)=>{
    const rich={WFSerializationType:'WFTextTokenString',Value:{string:'שלום \uFFFC!',attachmentsByRange:{'{5, 1}':{Type:'ActionOutput',OutputUUID:id(1),OutputName:'תוצאה'}}}};
    await create(page,data([action('gettext',1,{WFTextActionText:'original',CustomOutputName:'מקור 😀'}),
        action('number',2,{WFNumberActionNumber:2,Hidden:reference(id(1)),Rich:rich,Named:{Value:{Type:'Variable',VariableName:'שם',Aggrandizements:[{Type:'WFCoercionVariableAggrandizement',CoercionItemClass:'WFStringContentItem'}]}}})]));
    await open(page);await inspect(page,1);record.text=await panel(page).textContent();
    assert.match(record.text,/מקור 😀/);assert.match(record.text,/\/Hidden/);assert.match(record.text,/attachmentsByRange/);assert.match(record.text,/as Text/);
    const entry=panel(page).locator('.sp-reference-entry[data-reference-kind="output"]').first();
    await entry.locator('summary').click();const go=entry.locator('[data-reference-role="producer"]');assert.equal(await go.count(),1);
    await go.focus();await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.actionIndex),'0');
    assert.equal(await page.locator(rootSelector('a')+' > .sp-open-details').getAttribute('aria-expanded'),'false');
 }],
 ['parameters/ambiguous-producers-and-foreign-action-references-stay-distinct',async(page,record)=>{
    await create(page,data([action('gettext',1,{WFTextActionText:'first'}),action('gettext',1,{WFTextActionText:'second'}),
        action('number',3,{WFNumberActionNumber:3,Reference:reference(id(1))}),
        action('number',4,{WFNumberActionNumber:4,Elsewhere:{Value:{Type:'Variable',VariableName:'not in selected'}}})]));
    await open(page);await inspect(page,2);record.text=await panel(page).textContent();
    assert.match(record.text,/2 matching producers/);assert.doesNotMatch(record.text,/not in selected/);
    assert.equal(await panel(page).locator('[data-reference-role="producer"]').count(),0);
 }],
 ['parameters/selection-expansion-and-filter-state-survive-details-reopen',async(page,record)=>{
    await create(page,data([number({Nested:{value:8},CustomOutputName:'chosen'}),action('number',2,{WFNumberActionNumber:2})]));
    await open(page);await inspect(page,0);await expand(page,prefix(0)+'/Nested');
    await inspect(page,1);await inspect(page,0);assert.equal(await field(page,prefix(0)+'/Nested').locator(':scope > details').evaluate(el=>el.open),true);
    const search=page.locator(rootSelector('a')+' > .sp-modal .sp-outline-search');await search.fill('chosen');
    await panel(page).locator('.sp-parameter-heading').focus();await page.keyboard.press('Escape');await open(page);
    assert.equal(await panel(page).getAttribute('data-selected-action-index'),'0');assert.equal(await search.inputValue(),'chosen');
    assert.equal(await field(page,prefix(0)+'/Nested').locator(':scope > details').evaluate(el=>el.open),true);
    await panel(page).locator('.sp-parameter-back').focus();await page.keyboard.press('Enter');
    record.active=await page.evaluate(()=>document.activeElement.dataset.outlineInspect);assert.equal(record.active,'0');
 }],
 ['parameters/multiple-previews-and-index-navigation-are-scoped',async(page,record)=>{
    const value=data([number({Nested:{same:true}}),action('number',1,{WFNumberActionNumber:4})]);
    await create(page,value);await create(page,value,'b');await open(page);await inspect(page,0);await open(page,'b');await inspect(page,1,'b');
    await panel(page,'b').locator('.sp-parameter-go').focus();await page.keyboard.press('Enter');
    record.focus=await page.evaluate(()=>({index:document.activeElement.dataset.actionIndex,root:document.activeElement.closest('.sp-container').parentElement.id}));
    assert.deepEqual(record.focus,{index:'1',root:'preview-b'});
    assert.equal(await panel(page).getAttribute('data-selected-action-index'),'0');
    assert.equal(await page.locator(rootSelector('a')+' > .sp-open-details').getAttribute('aria-expanded'),'true');
 }],
 ['parameters/missing-null-and-malformed-parameter-containers-remain-explicit',async(page,record)=>{
    const actions=[{WFWorkflowActionIdentifier:'example.synthetic.no-fields'},
        {WFWorkflowActionIdentifier:'example.synthetic.null-fields',WFWorkflowActionParameters:null},
        {WFWorkflowActionIdentifier:'example.synthetic.scalar-fields',WFWorkflowActionParameters:'original scalar'},
        {WFWorkflowActionIdentifier:'example.synthetic.empty-fields',WFWorkflowActionParameters:{}}];
    await create(page,data(actions));await open(page);await inspect(page,0);
    assert.match(await panel(page).textContent(),/No WFWorkflowActionParameters field/);
    await inspect(page,1);assert.equal(await leafText(page,prefix(1)),'null');
    await inspect(page,2);assert.equal(await leafText(page,prefix(2)),'"original scalar"');
    await inspect(page,3);assert.match(await panel(page).textContent(),/0 (stored )?fields/);
    record.original=await page.evaluate(()=>window.inputs.a.WFWorkflowActions.map(a=>({present:Object.hasOwn(a,'WFWorkflowActionParameters'),value:a.WFWorkflowActionParameters})));
 }],
 ['parameters/large-collections-page-and-stop-at-an-honest-budget',async(page,record)=>{
    await create(page,data([number({Large:Array.from({length:2200},(_,i)=>i)})]));await open(page);await inspect(page,0);
    const path=prefix(0)+'/Large';await expand(page,path);const children=()=>field(page,path).locator(':scope > details > .sp-parameter-children > .sp-parameter-node');
    assert.equal(await children().count(),100);
    const more=field(page,path).locator(':scope > details > .sp-parameter-children > .sp-parameter-more-row > button');
    await more.click();assert.equal(await children().count(),200);
    for(let i=0;i<22&&await more.count()&&!await more.isDisabled();i++)await more.click();
    record.rendered=await panel(page).locator('.sp-parameter-node').count();assert.ok(record.rendered<=2000);
    assert.match(await field(page,path).textContent(),/2,000|2000/);assert.match(await field(page,path).textContent(),/not displayed|display limit/i);
    assert.equal(await page.evaluate(()=>window.inputs.a.WFWorkflowActions[0].WFWorkflowActionParameters.Large.length),2200);
 }],
 ['parameters/deep-cyclic-and-repeated-in-memory-values-do-not-fabricate-data',async(page,record)=>{
    await create(page,data([number({})]),'a','deep-cycle');await open(page);await inspect(page,0);
    const cycle=prefix(0)+'/Cycle';await expand(page,cycle);assert.match(await field(page,cycle+'/self').textContent(),/Cycle to/);
    const repeated=prefix(0)+'/Repeated';await expand(page,repeated);await expand(page,repeated+'/0');await expand(page,repeated+'/1');
    assert.equal(await leafText(page,repeated+'/0/label'),'"same object"');assert.equal(await leafText(page,repeated+'/1/label'),'"same object"');
    record.depth=await page.evaluate(async path=>{
        let opened=0;for(let i=0;i<50;i++){
            const node=[...document.querySelectorAll('.sp-action-parameters [data-parameter-path]')].find(e=>e.dataset.parameterPath===path);
            const details=node?.querySelector(':scope > details');if(!details)break;
            details.open=true;await new Promise(resolve=>setTimeout(resolve,0));opened++;path+='/next';
        }return opened;
    },prefix(0)+'/Deep');
    assert.ok(record.depth<=33);assert.match(await panel(page).textContent(),/32 levels|depth limit/i);
 }],
 ['parameters/native-date-binary-view-range-and-long-text-types',async(page,record)=>{
    await create(page,data([number({LongText:'😀'.repeat(40000)})]),'a','binary-date');await open(page);await inspect(page,0);
    assert.match(await field(page,prefix(0)+'/When').textContent(),/2026-12-05T00:00:00.000Z/);
    assert.match(await field(page,prefix(0)+'/InvalidDate').textContent(),/Invalid Date/);
    assert.match(await field(page,prefix(0)+'/Bytes').textContent(),/00 ff 80 0d 0a c3 a9/);
    assert.doesNotMatch(await leafText(page,prefix(0)+'/Bytes'),/63|58/);
    assert.equal(await leafText(page,prefix(0)+'/NegativeZero'),'-0');
    const bytes=field(page,prefix(0)+'/LongBytes');assert.match(await bytes.textContent(),/64 of 80 bytes/);await bytes.locator('button').click();assert.match(await bytes.textContent(),/80 of 80 bytes/);
    const long=field(page,prefix(0)+'/LongText');assert.match(await long.textContent(),/4096 of 80000/);await long.locator('button').click();assert.match(await long.textContent(),/8192 of 80000/);
    record.empty=await field(page,prefix(0)+'/EmptyBytes').textContent();assert.match(record.empty,/0 bytes/);
 }],
 ['parameters/metadata-keys-rtl-and-keyboard-on-390px',async(page,record)=>{
    await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:'dark'});
    const key='שלום/~'+('שםארוך'.repeat(30));await create(page,data([action('example.synthetic.parameters',1,{[key]:'ערך 😀 <img>',Payload:{Zero:0}})]));
    await page.evaluate(()=>document.documentElement.dir='rtl');await open(page);await inspect(page,0);await expand(page,prefix(0)+'/Payload');
    assert.match(await panel(page).textContent(),/גוף <b>literal<\/b>/);assert.equal(await panel(page).locator('b,img').count(),0);
    record.geometry=await panel(page).evaluate(el=>({width:el.getBoundingClientRect().width,client:el.clientWidth,scroll:el.scrollWidth,dir:getComputedStyle(el.querySelector('.sp-parameter-key')).direction}));
    assert.ok(record.geometry.width<=390);assert.ok(record.geometry.scroll<=record.geometry.client+2);
    assert.equal(await panel(page).locator('button:not([type="button"])').count(),0);
    record.screenshotSHA256=sha(await page.screenshot({path:resolve(output,'parameters-rtl.png')}));
 }],
 ['parameters/delta-group-context-and-malformed-markers-remain-visible',async(page,record)=>{
    const group=(name,n,key,mode,params={})=>action(name,n,{GroupingIdentifier:key,WFControlFlowMode:mode,...params});
    await create(page,data([
        group('conditional',1,'if',0,{WFCondition:100,WFInput:'test'}),
        group('repeat.each',2,'loop',0,{WFInput:'items'}),action('number',3,{WFNumberActionNumber:3,Nested:{value:1}}),
        group('repeat.each',4,'loop',2),group('conditional',5,'if',1),
        action('number',6,{WFNumberActionNumber:6}),group('conditional',7,'if',2),group('repeat.count',8,'orphan',2)]));
    await open(page);await inspect(page,2);record.inside=await panel(page).locator('.sp-parameter-context').textContent();
    assert.match(record.inside,/Action 1:/);assert.match(record.inside,/Action 2:/);assert.doesNotMatch(record.inside,/Action 5:/);
    await inspect(page,5);record.otherwise=await panel(page).locator('.sp-parameter-context').textContent();
    assert.match(record.otherwise,/Action 1:/);assert.match(record.otherwise,/Action 5:/);
    await inspect(page,7);assert.match(await panel(page).textContent(),/Group needs review/);
 }],
 ['parameters/delta-nested-preview-back-navigation-stays-in-own-dialog',async(page,record)=>{
    const value=data([number({Nested:{same:true}}),action('number',2,{WFNumberActionNumber:2})]);
    await create(page,value);await open(page);await inspect(page,0);
    await page.evaluate(value=>{const target=document.createElement('div');target.id='preview-inner';
        document.querySelector('#preview-a > .sp-container').prepend(target);window.makePreview('inner',value);},value);
    await open(page,'inner');await inspect(page,1,'inner');
    await panel(page).locator('.sp-parameter-back').focus();await page.keyboard.press('Enter');
    record.focus=await page.evaluate(()=>({index:document.activeElement.dataset.outlineInspect,root:document.activeElement.closest('.sp-container').parentElement.id}));
    assert.deepEqual(record.focus,{index:'0',root:'preview-a'});
    assert.equal(await panel(page,'inner').getAttribute('data-selected-action-index'),'1');
 }],
 ['parameters/delta-text-cap-keeps-surrogate-boundary-and-disables-control',async(page,record)=>{
    await create(page,data([number({LongText:'a'+'😀'.repeat(40000)})]));await open(page);await inspect(page,0);
    const target=field(page,prefix(0)+'/LongText');const more=target.locator('button');
    for(let i=0;i<20&&!await more.isDisabled();i++)await more.click();
    record.limitText=await target.locator('.sp-parameter-note').textContent();
    record.units=await target.locator('.sp-parameter-value').evaluate(el=>JSON.parse(el.textContent).length);
    assert.equal(record.units,65535);assert.equal(await more.isDisabled(),true);
    assert.match(record.limitText,/Display limit reached/);assert.match(record.limitText,/65535 of 80001/);
    assert.equal(await target.locator('.sp-parameter-value').evaluate(el=>JSON.parse(el.textContent).endsWith('\uD83D')),false);
 }],
 ['control/original-cards-data-and-details-disabled-preserved',async(page,record)=>{
    const value=data([number({NeverShownBefore:'kept'})]);await create(page,value);
    assert.equal(await page.locator(rootSelector('a')+' .card[data-action-index="0"]').count(),1);
    await page.evaluate(()=>{window.previews.a.destroy();window.previews.a=new window.ShortcutPreview({selector:'#preview-a',data:window.inputs.a,meta:false,variables:true});});
    assert.equal(await panel(page).count(),0);assert.equal(await page.locator(rootSelector('a')+' .sp-show-variables').count(),1);
    record.headings=await page.locator(rootSelector('a')+' .card').allTextContents();
 }],
];
const selected=process.env.PREVIEW_CASE_FILTER?cases.filter(([name])=>process.env.PREVIEW_CASE_FILTER.split(',').some(prefix=>name.startsWith(prefix))):cases;
if(!selected.length)throw new Error('No selected cases');
let browser;
try{
 await server.listen();browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});result.browserVersion=browser.version();
 const warmup=await browser.newPage();
 await warmup.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__parameters');
 await warmup.evaluate(async()=>{await import('/src/main.ts');});
 await warmup.waitForLoadState('networkidle');
 result.dependencyWarmup={completedUTC:new Date().toISOString(),url:warmup.url()};
 await warmup.close();
 for(const [id,exercise] of selected){
  const page=await browser.newPage({viewport:{width:1200,height:850}});page.setDefaultTimeout(2200);const record={id,status:'INCOMPLETE'};
  page.on('pageerror',error=>result.pageErrors.push({id,message:error.message}));
  try{
   await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__parameters');
   await page.evaluate(async()=>{
    window.ShortcutPreview=(await import('/src/main.ts')).ShortcutPreview;
    window.previews={};window.inputs={};window.before={};window.submissions=0;
    window.fingerprint=value=>{const seen=new Map();return JSON.stringify(value,function(key,item){
        if(typeof item==='object'&&item!==null){if(seen.has(item))return {$cycle:seen.get(item)};seen.set(item,seen.size);}
        if(item instanceof DataView)return {DataView:[...new Uint8Array(item.buffer,item.byteOffset,item.byteLength)]};
        return item;
    });};
    window.makePreview=(key,value)=>{window.inputs[key]=value;window.before[key]=window.fingerprint(value);
        window.previews[key]=new window.ShortcutPreview({selector:'#preview-'+key,data:value,header:true,meta:true,variables:true});};
    window.registerPreviewActionMetadata({'example.synthetic.parameters':{title:'פעולה <b>literal</b>',params:{Payload:'גוף <b>literal</b>'}}});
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
