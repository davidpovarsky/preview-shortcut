import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL,fileURLToPath} from 'node:url';
const source=resolve(process.env.PREVIEW_SOURCE),packed=resolve(process.env.PREVIEW_PACKED),out=resolve(process.env.PREVIEW_EVIDENCE);
await mkdir(out);
const sha=b=>createHash('sha256').update(b).digest('hex'),pkg=JSON.parse(readFileSync(resolve(packed,'package.json')));
const targets={manifest:'package.json',entry:pkg.exports['.'].import,css:pkg.exports['./css'],types:pkg.typings,
    flowTypes:'dist/variable-flow.d.ts',panelTypes:'dist/variable-flow-panel.d.ts'};
const hashes=()=>Object.fromEntries(Object.entries(targets).map(([key,path])=>[key,{path,sha256:sha(readFileSync(resolve(packed,path)))}]));
const result={schema:'preview-variable-flow-packed-consumer/1',startedUTC:new Date().toISOString(),
    producerSHA256:sha(readFileSync(fileURLToPath(import.meta.url))),targetsBefore:hashes(),cases:[],pageErrors:[],status:'INCOMPLETE'};
const require=createRequire(resolve(source,'package.json')),{createServer}=await import(pathToFileURL(require.resolve('vite')).href),
    {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const cacheDir=await mkdtemp(resolve(tmpdir(),'preview-variable-flow-packed-'));
const server=await createServer({root:packed,cacheDir,configFile:false,logLevel:'error',
    plugins:[{name:'packed-flow-host',configureServer(server){server.middlewares.use((req,res,next)=>{
        if(req.url!='/__flow_consumer')return next();
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
        res.end('<!doctype html><html><head><link rel="stylesheet" href="/'+targets.css.replace(/^\.\//,'')+'"></head><body><div id="preview-a" style="position:relative;height:700px;overflow:auto"></div><div id="preview-b" style="position:relative;height:700px;overflow:auto"></div></body></html>');
    });}}],server:{host:'127.0.0.1',port:0,fs:{allow:[packed,realpathSync(resolve(source,'node_modules')),cacheDir]}}});
const panel=(page,key='a')=>page.locator('#preview-'+key+' > .sp-container > div > .sp-variables-container > .sp-variable-flow');
const open=async(page,key='a')=>{const b=page.locator('#preview-'+key+' > .sp-container > div > .sp-show-variables');await b.focus();await page.keyboard.press('Enter');};
const use=async(page,index,key='a')=>{
    const variable=panel(page,key).locator('.sp-variable-flow-variable').first(),summary=variable.locator(':scope > summary');
    if(!await variable.evaluate(el=>el.open)){await summary.focus();await page.keyboard.press('Enter');}
    const row=variable.locator('.sp-variable-flow-use[data-variable-use-index="'+index+'"]');
    await row.waitFor({state:'attached'});
    if(!await row.evaluate(el=>el.open)){await row.locator(':scope > summary').focus();await page.keyboard.press('Enter');}
    await row.locator('.sp-variable-flow-use-body').waitFor({state:'attached'});
    return row;
};
let browser;
try{
 await server.listen();browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});result.browserVersion=browser.version();
 const page=await browser.newPage({viewport:{width:1200,height:850}});page.setDefaultTimeout(3500);
 page.on('pageerror',error=>result.pageErrors.push(error.message));
 await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__flow_consumer');
 await page.evaluate(async entry=>{
    window.ShortcutPreview=(await import(entry)).ShortcutPreview;
    const a=(id,p={})=>({WFWorkflowActionIdentifier:'is.workflow.actions.'+id,WFWorkflowActionParameters:p});
    const v=name=>({WFSerializationType:'WFTextTokenAttachment',Value:{Type:'Variable',VariableName:name}});
    window.fixture={WFWorkflowName:'Packed flow',WFWorkflowTypes:[],WFWorkflowImportQuestions:[],WFWorkflowActions:[
        a('setvariable',{WFVariableName:'x',WFInput:'initial'}),
        a('conditional',{GroupingIdentifier:'if',WFControlFlowMode:0,WFCondition:100,WFInput:'input'}),
        a('setvariable',{WFVariableName:'x',WFInput:'true branch'}),
        a('conditional',{GroupingIdentifier:'if',WFControlFlowMode:1}),
        a('appendvariable',{WFVariableName:'x',WFInput:v('x')}),
        a('conditional',{GroupingIdentifier:'if',WFControlFlowMode:2}),
        a('getvariable',{WFVariable:'x'})]};
    window.before=JSON.stringify(window.fixture);window.a=new window.ShortcutPreview({selector:'#preview-a',data:window.fixture,variables:true});
    window.b=new window.ShortcutPreview({selector:'#preview-b',data:window.fixture,variables:true});
 },'/'+targets.entry.replace(/^\.\//,''));
 await open(page);const joined=await use(page,6),branch=await use(page,4);
 const join=await joined.locator('[data-variable-flow-role="write"]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.variableFlowAction)));
 const branchWrites=await branch.locator('[data-variable-flow-role="write"]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.variableFlowAction)));
 assert.deepEqual(join,[2,4]);assert.deepEqual(branchWrites,[0]);assert.equal(await joined.getAttribute('data-variable-may-have-no-write'),'false');
 result.cases.push({id:'packed-flow/declared-export-branch-alternatives-and-read-before-write',status:'PASS',join,branchWrites});

 await open(page,'b');const other=await use(page,6,'b');await branch.locator('[data-variable-flow-role="write"]').focus();await page.keyboard.press('Enter');
 const focus=await page.evaluate(()=>({index:document.activeElement.dataset.actionIndex,root:document.activeElement.closest('.sp-container').parentElement.id,
    otherOpen:document.querySelector('#preview-b > .sp-container > div > .sp-show-variables').getAttribute('aria-expanded'),
    identity:window.a.data===window.fixture&&window.b.data===window.fixture,unchanged:JSON.stringify(window.fixture)===window.before}));
 assert.deepEqual(focus,{index:'0',root:'preview-a',otherOpen:'true',identity:true,unchanged:true});
 await open(page);assert.equal(await joined.evaluate(el=>el.open),true);
 result.cases.push({id:'packed-flow/scoped-keyboard-navigation-and-preserved-expansion',status:'PASS',actual:focus});

 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{
    document.documentElement.dir='rtl';
    const a=(id,p)=>({WFWorkflowActionIdentifier:'is.workflow.actions.'+id,WFWorkflowActionParameters:p});
    window.loopFixture={WFWorkflowName:'זרימה',WFWorkflowTypes:[],WFWorkflowImportQuestions:[],WFWorkflowActions:[
        a('setvariable',{WFVariableName:'שם 😀',WFInput:'start'}),
        a('repeat.each',{GroupingIdentifier:'loop',WFControlFlowMode:0,WFInput:['first','second']}),
        a('getvariable',{WFVariable:'שם 😀'}),a('setvariable',{WFVariableName:'שם 😀',WFInput:'later'}),
        a('repeat.each',{GroupingIdentifier:'loop',WFControlFlowMode:2}),a('getvariable',{WFVariable:'שם 😀'})]};
    window.loopBefore=JSON.stringify(window.loopFixture);window.loopPreview=new window.ShortcutPreview({selector:'#preview-b',data:window.loopFixture,variables:true});
 });
 await open(page,'b');const loopUse=await use(page,2,'b');
 const loopWrites=await loopUse.locator('[data-variable-flow-role="write"]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.variableFlowAction)));
 assert.deepEqual(loopWrites,[0,3]);assert.equal(await loopUse.getAttribute('data-variable-loop-carried'),'true');
 const widths=await panel(page,'b').evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
 assert.ok(widths.scroll<=widths.client+1,JSON.stringify(widths));
 assert.equal(await page.evaluate(()=>window.loopPreview.data===window.loopFixture&&JSON.stringify(window.loopFixture)===window.loopBefore),true);
 result.cases.push({id:'packed-flow/loop-backedge-hebrew-and-shipped-narrow-css',status:'PASS',loopWrites,widths});

 await page.evaluate(()=>{
    const a=(id,p)=>({WFWorkflowActionIdentifier:'is.workflow.actions.'+id,WFWorkflowActionParameters:p});
    window.bad={WFWorkflowName:'Needs review',WFWorkflowActions:[a('setvariable',{WFVariableName:'x',WFInput:'value'}),
        a('conditional',{GroupingIdentifier:'unclosed',WFControlFlowMode:0,WFCondition:100,WFInput:'input'}),a('getvariable',{WFVariable:'x'})]};
    window.badBefore=JSON.stringify(window.bad);window.badPreview=new window.ShortcutPreview({selector:'#preview-a',data:window.bad,variables:true});
 });
 await open(page);const badUse=await use(page,2);
 assert.equal(await badUse.getAttribute('data-variable-analysis-status'),'unavailable');
 assert.equal(await badUse.locator('[data-variable-flow-role="write"]').count(),0);
 assert.equal(await badUse.getAttribute('data-variable-may-have-no-write'),'unknown');
 assert.match(await badUse.textContent(),/not analyzed/i);
 assert.equal(await page.evaluate(()=>window.badPreview.data===window.bad&&JSON.stringify(window.bad)===window.badBefore),true);
 assert.match(readFileSync(resolve(packed,targets.flowTypes),'utf8'),/analyzeVariableFlow/);
 assert.match(readFileSync(resolve(packed,targets.panelTypes),'utf8'),/renderVariableFlow/);
 result.cases.push({id:'packed-flow/malformed-groups-refuse-guesses-and-types-are-shipped',status:'PASS'});
 await page.close();result.status=result.pageErrors.length?'FAIL_PAGE_ERROR':'PASS_PACKED_CONSUMER';
}catch(error){result.status='FAIL_PACKED_CONSUMER';result.error=String(error.stack??error);}
finally{
 if(browser)await browser.close();await server.close();await rm(cacheDir,{recursive:true,force:true});
 result.targetsAfter=hashes();result.targetsUnchanged=JSON.stringify(result.targetsBefore)===JSON.stringify(result.targetsAfter);
 if(!result.targetsUnchanged)result.status='FAIL_EXPORTED_TARGET_MUTATION';result.finishedUTC=new Date().toISOString();
 await writeFile(resolve(out,'result.original.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({status:result.status,cases:result.cases.map(c=>({id:c.id,status:c.status})),targetsUnchanged:result.targetsUnchanged,pageErrors:result.pageErrors,error:result.error}));
 if(result.status!=='PASS_PACKED_CONSUMER')process.exitCode=1;
}
