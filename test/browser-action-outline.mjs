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
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'action-outline-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const paths = ['src/action-outline.ts', 'src/render.ts', 'src/reference-panel.ts', 'src/style.css', 'test/browser-action-outline.mjs'];
const hashes = () => Object.fromEntries(paths.map(p => [p, existsSync(resolve(root, p)) ? sha(readFileSync(resolve(root, p))) : null]));
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const result = {schema: 'preview-action-outline-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    inputsBefore: hashes(), cases: [], pageErrors: [], status: 'INCOMPLETE'};
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE);
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-action-outline-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error',
    resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'outline-test-host', configureServer(server) {server.middlewares.use((req, res, next) => {
        if (req.url !== '/__outline') return next();
        res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
        res.end('<!doctype html><html><body><form id="host-form"><div id="preview-a" style="position:relative;height:700px;overflow:auto"></div><div id="preview-b" style="position:relative;height:700px;overflow:auto"></div></form></body></html>');
    });}}],
    server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const title = 'אפשרות 😀 <b>literal</b>';
const needle = 'מחט 😀 e\u0301';
const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const action = (name, n, params = {}) => ({WFWorkflowActionIdentifier: 'is.workflow.actions.' + name,
    WFWorkflowActionParameters: {UUID: id(n), ...params}});
const group = (name, n, key, mode, params = {}) => action(name, n, {GroupingIdentifier: key, WFControlFlowMode: mode, ...params});
const fixture = () => ({WFWorkflowName: 'Action outline', WFWorkflowTypes: [], WFWorkflowImportQuestions: [], WFWorkflowActions: [
    group('conditional', 1, 'if-a', 0, {WFCondition: 100, WFInput: 'check'}),
    action('gettext', 2, {WFTextActionText: 'ordinary'}),
    group('choosefrommenu', 3, 'menu-a', 0, {WFMenuPrompt: 'בחר', WFMenuItems: [title]}),
    group('choosefrommenu', 4, 'menu-a', 1, {WFMenuItemTitle: title}),
    group('repeat.count', 5, 'repeat-a', 0, {WFRepeatCount: 2}),
    action('gettext', 2, {WFTextActionText: 'target', CustomOutputName: needle}),
    group('repeat.count', 7, 'repeat-a', 2),
    group('choosefrommenu', 8, 'menu-a', 2),
    group('conditional', 9, 'if-a', 1),
    {WFWorkflowActionIdentifier: 'example.synthetic.outline', WFWorkflowActionParameters: {UUID: id(10), CustomOutputName: 'מקור'}},
    group('conditional', 11, 'if-a', 2),
    action('nothing', 12),
]});
const create = (page, data, key = 'a', options = {}) => page.evaluate(({data, key, options}) => {
    window.fixtures[key] = JSON.stringify(data);
    window.previews[key] = new window.ShortcutPreview({selector: '#preview-' + key, data, header: true, meta: true, variables: true,
        framework7: window.previews.a?.framework7, ...options});
}, {data, key, options});
const outline = (page, key = 'a') => page.locator('#preview-' + key + ' > .sp-container > .sp-modal .sp-action-outline');
const rows = (page, key = 'a') => outline(page, key).locator('[data-outline-index]');
const open = async (page, key = 'a') => {await page.locator('#preview-' + key + ' > .sp-container > .sp-open-details').focus(); await page.keyboard.press('Enter');};
const visible = (page, key = 'a') => rows(page, key).evaluateAll(elements => elements.filter(e => !e.hidden).map(e => +e.dataset.outlineIndex));
const preserve = async page => {
    const data = await page.evaluate(() => Object.keys(window.previews).map(key => ({same: JSON.stringify(window.previews[key].data) === window.fixtures[key],
        indices: [...document.querySelectorAll('#preview-' + key + ' .card[data-action-index]')]
            .filter(e => e.closest('.sp-container') === document.querySelector('#preview-' + key + ' > .sp-container')).map(e => +e.dataset.actionIndex),
        expected: window.previews[key].data.WFWorkflowActions.map((_, i) => i)})));
    for (const value of data) {assert.equal(value.same, true); assert.deepEqual(value.indices, value.expected);}
    assert.equal(await page.evaluate(() => window.submissions), 0);
};
const cases = [
    ['outline/all-original-actions-canonical-groups-and-safe-labels', async (page, record) => {
        await create(page, fixture()); await open(page);
        assert.equal(await outline(page).count(), 1);
        record.rows = await rows(page).evaluateAll(elements => elements.map(e => ({index: +e.dataset.outlineIndex,
            role: e.dataset.outlineRole, depth: +e.dataset.outlineDepth, text: e.textContent})));
        assert.deepEqual(record.rows.map(e => e.index), Array.from({length: 12}, (_, i) => i));
        assert.deepEqual(record.rows.map(e => e.role), ['start', 'action', 'start', 'branch', 'start', 'action', 'end', 'end', 'branch', 'action', 'end', 'action']);
        assert.deepEqual(record.rows.map(e => e.depth), [0, 1, 1, 1, 2, 3, 2, 1, 0, 1, 0, 0]);
        assert.ok(record.rows[3].text.includes(title)); assert.ok(record.rows[5].text.includes(needle));
        assert.ok(record.rows[9].text.includes('חיצוני 😀 <b>literal</b>'));
        assert.equal(await outline(page).locator('b').count(), 0);
        assert.ok(!await outline(page).textContent().then(t => t.includes('OVERRIDE BUILTIN')));
    }],
    ['outline/collapse-is-bounded-and-retains-nested-state', async (page, record) => {
        await create(page, fixture()); await open(page);
        const toggle = index => outline(page).locator('[data-outline-toggle="' + index + '"]');
        await toggle(4).click(); assert.deepEqual(await visible(page), [0, 1, 2, 3, 4, 7, 8, 9, 10, 11]);
        await toggle(0).click(); assert.deepEqual(await visible(page), [0, 11]);
        await toggle(0).click(); assert.deepEqual(await visible(page), [0, 1, 2, 3, 4, 7, 8, 9, 10, 11]);
        assert.equal(await toggle(4).getAttribute('aria-expanded'), 'false');
        await toggle(4).click(); assert.equal((await visible(page)).length, 12);
        record.indices = await rows(page).evaluateAll(elements => elements.map(e => +e.dataset.outlineIndex));
        assert.equal(record.indices.length, 12);
    }],
    ['outline/search-reveals-exact-match-with-structural-context', async (page, record) => {
        await create(page, fixture()); await open(page);
        await outline(page).locator('[data-outline-toggle="0"]').click();
        const search = outline(page).getByRole('searchbox', {name: 'Find actions'});
        await search.fill(needle.normalize('NFC'));
        record.visible = await visible(page);
        assert.deepEqual(record.visible, [0, 2, 3, 4, 5, 6, 7, 10]);
        assert.deepEqual(await rows(page).evaluateAll(elements => elements.filter(e => e.dataset.outlineMatch === 'true').map(e => +e.dataset.outlineIndex)), [5]);
        assert.match(await outline(page).locator('[role="status"]').textContent(), /1 matching action.*12/);
        await search.fill('no such action'); assert.deepEqual(await visible(page), []);
        assert.match(await outline(page).locator('[role="status"]').textContent(), /0 matching actions/);
        await search.press('Escape'); assert.equal(await search.inputValue(), '');
        assert.deepEqual(await visible(page), [0, 11]);
        assert.equal(await page.locator('#preview-a > .sp-container > .sp-open-details').getAttribute('aria-expanded'), 'true');
    }],
    ['outline/keyboard-navigation-uses-index-and-own-preview', async (page, record) => {
        await create(page, fixture()); await create(page, fixture(), 'b'); await open(page); await open(page, 'b');
        const button = outline(page, 'b').locator('[data-outline-source="5"]');
        await button.focus(); await page.keyboard.press('ArrowDown');
        assert.equal(await page.evaluate(() => document.activeElement.dataset.outlineSource), '6');
        await page.keyboard.press('Home'); assert.equal(await page.evaluate(() => document.activeElement.dataset.outlineSource), '0');
        await page.keyboard.press('End'); assert.equal(await page.evaluate(() => document.activeElement.dataset.outlineSource), '11');
        await button.focus(); await page.keyboard.press('Enter');
        record.actual = await page.evaluate(() => ({index: document.activeElement?.getAttribute('data-action-index'),
            owner: document.activeElement?.closest('.sp-preview')?.id, hash: location.hash,
            a: document.querySelector('#preview-a > .sp-container > .sp-open-details').getAttribute('aria-expanded'),
            b: document.querySelector('#preview-b > .sp-container > .sp-open-details').getAttribute('aria-expanded')}));
        assert.deepEqual(record.actual, {index: '5', owner: 'preview-b', hash: '', a: 'true', b: 'false'});
    }],
    ['outline/malformed-markers-stay-visible-and-cannot-collapse', async (page, record) => {
        const data = fixture(); data.WFWorkflowActions = [
            group('conditional', 1, 'open', 0, {WFCondition: 100, WFInput: 'x'}),
            group('repeat.count', 2, 'foreign-end', 2),
            {WFWorkflowActionIdentifier: 'example.synthetic.outline', WFWorkflowActionParameters: {GroupingIdentifier: 'opaque', WFControlFlowMode: 0}},
            action('nothing', 4)];
        await create(page, data); await open(page); assert.equal(await rows(page).count(), 4);
        record.rows = await rows(page).evaluateAll(elements => elements.map(e => ({index: +e.dataset.outlineIndex, role: e.dataset.outlineRole, text: e.textContent})));
        assert.deepEqual(record.rows.map(e => e.role), ['start', 'action', 'action', 'action']);
        assert.match(record.rows[0].text, /no matching end marker/i); assert.match(record.rows[1].text, /does not match the open group/i);
        assert.equal(await outline(page).locator('[data-outline-toggle]:not([disabled])').count(), 0);
        await outline(page).getByRole('searchbox').fill('foreign-end'); assert.deepEqual(await visible(page), []);
        await outline(page).getByRole('searchbox').fill('matching end marker'); assert.deepEqual(await visible(page), [0, 1]);
    }],
    ['outline/reload-discards-stale-navigation-and-search', async (page, record) => {
        await create(page, fixture()); await open(page);
        await outline(page).getByRole('searchbox').fill(needle);
        await page.evaluate(() => {window.oldOutlineButton=document.querySelector('[data-outline-source="5"]');});
        const data = fixture(); data.WFWorkflowActions=[action('nothing', 90), action('gettext', 91, {WFTextActionText: 'new'})];
        await page.evaluate(data => {window.previews.a.load(data); window.fixtures.a=JSON.stringify(data);}, data);
        assert.equal(await rows(page).count(), 2);assert.equal(await outline(page).locator('.sp-outline-search').inputValue(), '');
        record.stale = await page.evaluate(() => {const before=document.activeElement;window.oldOutlineButton.click();return document.activeElement===before;});assert.equal(record.stale, true);
        await open(page); await outline(page).locator('[data-outline-source="1"]').focus();await page.keyboard.press('Space');
        assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-action-index')), '1');
    }],
    ['outline/narrow-rtl-deep-context-and-real-tab-access', async (page, record) => {
        await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:'dark'});
        const data=fixture(); data.WFWorkflowActions=[];
        for(let i=0;i<18;i++)data.WFWorkflowActions.push(group('repeat.count',i+1,'deep-'+i,0,{WFRepeatCount:2}));
        data.WFWorkflowActions.push(action('gettext',50,{CustomOutputName:'שםארוך'.repeat(45)+' 😀',WFTextActionText:'עברית'}));
        for(let i=17;i>=0;i--)data.WFWorkflowActions.push(group('repeat.count',80+i,'deep-'+i,2));
        await create(page,data);await page.evaluate(()=>document.documentElement.dir='rtl');await open(page);
        assert.equal(await rows(page).count(),37);
        const search=outline(page).getByRole('searchbox');await search.focus();await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(()=>document.activeElement.closest('.sp-action-outline')!==null),true);
        record.geometry=await outline(page).evaluate(el=>({width:el.getBoundingClientRect().width,client:el.clientWidth,scroll:el.scrollWidth}));
        assert.ok(record.geometry.width<=390);assert.ok(record.geometry.scroll<=record.geometry.client+2);
        assert.equal(await outline(page).locator('[data-outline-index="18"]').getAttribute('data-outline-depth'),'18');
        record.screenshotSHA256=sha(await page.screenshot({path:resolve(output,'outline-rtl.png'),fullPage:true}));
    }],
    ['outline/presentation-bidi-isolation-for-status-and-warnings', async (page, record) => {
        await page.setViewportSize({width:390,height:844});await page.emulateMedia({colorScheme:'dark'});
        const data=fixture();data.WFWorkflowActions=[
            group('conditional',1,'outer',0,{WFCondition:100,WFInput:'x'}),
            group('repeat.count',2,'wrong-end',2),
            action('gettext',3,{CustomOutputName:'שלום 😀 e\u0301',WFTextActionText:'עברית'}),
            group('conditional',4,'outer',2)];
        await create(page,data);await page.evaluate(()=>document.documentElement.dir='rtl');await open(page);
        await outline(page).scrollIntoViewIfNeeded();
        record.directions=await outline(page).evaluate(el=>({
            status:getComputedStyle(el.querySelector('.sp-outline-status')).direction,
            help:getComputedStyle(el.querySelector('.sp-outline-help')).direction,
            warning:getComputedStyle(el.querySelector('.sp-outline-warning')).direction,
            output:getComputedStyle(el.querySelector('.sp-outline-output')).direction,
        }));
        record.screenshotSHA256=sha(await page.screenshot({path:resolve(output,'outline-bidi.png')}));
        assert.deepEqual(record.directions,{status:'ltr',help:'ltr',warning:'ltr',output:'rtl'});
    }],
    ['outline/delta-diagnostics-remain-context-inside-a-matched-group', async (page, record) => {
        const data=fixture();data.WFWorkflowActions=[
            group('conditional',1,'outer',0,{WFCondition:100,WFInput:'x'}),
            group('repeat.count',2,'wrong-end',2),
            action('gettext',3,{WFTextActionText:'payload',CustomOutputName:'unique diagnostic target'}),
            group('conditional',4,'outer',2),
            action('nothing',5)];
        await create(page,data);await open(page);
        assert.equal(await outline(page).locator('[data-outline-toggle="0"]').isDisabled(),true);
        assert.equal(await outline(page).locator('.sp-outline-collapse').isDisabled(),true);
        await outline(page).getByRole('searchbox').fill('unique diagnostic target');
        record.visible=await visible(page);
        assert.deepEqual(record.visible,[0,1,2,3]);
        assert.match(await outline(page).locator('[data-outline-index="1"]').textContent(),/does not match the open group/);
        assert.deepEqual(await rows(page).evaluateAll(elements=>elements.filter(e=>e.dataset.outlineMatch==='true').map(e=>+e.dataset.outlineIndex)),[2]);
    }],
    ['outline/details-disabled-and-existing-reference-controls-preserved', async page => {
        await create(page,fixture(),'a',{meta:false});assert.equal(await outline(page).count(),0);
        assert.equal(await page.locator('#preview-a .sp-show-variables').count(),1);
        const data=fixture();data.WFWorkflowActions=[action('gettext',1,{WFTextActionText:'source'}),
            action('setvariable',2,{WFVariableName:'named',WFInput:{WFSerializationType:'WFTextTokenAttachment',Value:{Type:'ActionOutput',OutputUUID:id(1),OutputName:'source'}}})];
        await create(page,data,'b');await open(page,'b');
        const entry=page.locator('#preview-b .sp-modal .sp-reference-entry[data-reference-kind="output"]');
        await entry.locator('summary').click();await entry.locator('[data-reference-role="producer"]').focus();await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-action-index')),'0');
    }],
];
const selected=process.env.PREVIEW_CASE_FILTER?cases.filter(([name])=>process.env.PREVIEW_CASE_FILTER.split(',').some(prefix=>name.startsWith(prefix))):cases;
if(!selected.length)throw new Error('No selected cases');
let browser;
try {
    await server.listen();browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});result.browserVersion=browser.version();
    for(const [id,exercise] of selected){
        const page=await browser.newPage({viewport:{width:1200,height:850}});page.setDefaultTimeout(1800);const record={id,status:'INCOMPLETE'};
        page.on('pageerror',error=>result.pageErrors.push({id,message:error.message}));
        try {
            await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__outline');
            await page.evaluate(async()=>{window.ShortcutPreview=(await import('/src/main.ts')).ShortcutPreview;window.fixtures={};window.previews={};window.submissions=0;
                window.registerPreviewActionMetadata({'example.synthetic.outline':{title:'חיצוני 😀 <b>literal</b>'},'gettext':{title:'OVERRIDE BUILTIN'}});
                document.getElementById('host-form').addEventListener('submit',event=>{event.preventDefault();window.submissions++;});});
            await exercise(page,record);await preserve(page);record.status='PASS';
        } catch(error){record.status='FAIL';record.error=String(error.stack??error);}
        finally{await page.close();result.cases.push(record);}
    }
    result.status=result.cases.every(c=>c.status==='PASS')&&!result.pageErrors.length?'PASS_ACTUAL_RENDERER':'FAIL_ACTUAL_RENDERER';
} catch(error){result.status='FAILED_HARNESS';result.error=String(error.stack??error);}
finally {
    if(browser)await browser.close();await server.close();await rm(cacheDir,{recursive:true,force:true});
    result.inputsAfter=hashes();result.inputsUnchanged=JSON.stringify(result.inputsBefore)===JSON.stringify(result.inputsAfter);
    if(!result.inputsUnchanged)result.status='FAIL_INPUT_MUTATED';result.finishedUTC=new Date().toISOString();
    await writeFile(resolve(output,'result.original.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({status:result.status,inputsUnchanged:result.inputsUnchanged,cases:result.cases.map(c=>({id:c.id,status:c.status,error:c.error?.split('\n')[0]})),pageErrors:result.pageErrors}));
    if(result.status!=='PASS_ACTUAL_RENDERER')process.exitCode=1;
}