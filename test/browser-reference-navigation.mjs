import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

// Exercise the original renderer and real pointer/keyboard activation. A UUID
// is unique within a workflow; two independent previews may reuse that UUID.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'reference-navigation-browser-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const hashes = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort().map(p => [p, sha(readFileSync(resolve(root, p)))]));
const result = {schema: 'preview-reference-navigation-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))), inputsBefore: hashes(), cases: [], pageErrors: [], status: 'INCOMPLETE'};
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const executablePath = process.env.CHROMIUM_EXECUTABLE;
result.browserSHA256 = executablePath ? sha(readFileSync(executablePath)) : null;
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-reference-navigation-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'reference-navigation-test-host', configureServer(server) { server.middlewares.use((request, response, next) => {
        if (request.url !== '/__navigation_host') return next();
        response.writeHead(200, {'Content-Type': 'text/html'});
        response.end('<!doctype html><html><body><main style="display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:16px"><div id="preview-a" style="display:block;position:relative;height:500px;overflow:auto"></div><div id="preview-b" style="display:block;position:relative;height:500px;overflow:auto"></div></main></body></html>');
    }); }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const wrap = Value => ({Value, WFSerializationType: 'WFTextTokenAttachment'});
const outputRef = n => wrap({Type: 'ActionOutput', OutputName: 'הפקה 😀 e\u0301', OutputUUID: uuid(n)});
const textAction = (n, text) => ({WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid(n), CustomOutputName: 'הפקה 😀 e\u0301', WFTextActionText: text}});
const nothing = {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(99)}};
const workflow = (name, {producer = 1, reference = 1, token = false, input = false, duplicate = false} = {}) => {
    const value = input ? wrap({Type: 'ExtensionInput'}) : token ? {WFSerializationType: 'WFTextTokenString', Value: {
        string: 'אב😀 \uFFFC סוף <b>literal</b>', attachmentsByRange: {'{5, 1}': {...outputRef(reference).Value,
            Aggrandizements: [{Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: 'מפתח😀'}, {Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFDictionaryContentItem'}]}},
    }} : outputRef(reference);
    const actions = [textAction(producer, 'synthetic source ' + name),
        ...Array.from({length: 10}, (_, i) => textAction(i + 20, 'synthetic spacing ' + i)),
        {WFWorkflowActionIdentifier: 'example.synthetic.navigation', WFWorkflowActionParameters: {UUID: uuid(90), Output: value}}, nothing];
    if (duplicate) actions.splice(1, 0, textAction(producer, 'distinct repeated-identity card'));
    return {WFWorkflowName: name, WFWorkflowHasShortcutInputVariables: input,
        WFWorkflowInputContentItemClasses: ['WFStringContentItem'], WFWorkflowTypes: [], WFWorkflowImportQuestions: [], WFWorkflowActions: actions};
};
const create = async (page, key, data, meta = false) => {
    const preserved = await page.evaluate(({key, data, meta}) => {
        const before = JSON.stringify(data); window.fixtures[key] = JSON.parse(before);
        window.previews[key] = new window.ShortcutPreview({selector: '#preview-' + key, data, header: true, meta, variables: false, framework7: window.previews.a?.framework7});
        return JSON.stringify(data) === before;
    }, {key, data, meta});
    assert.equal(preserved, true); await page.evaluate(() => document.fonts.ready);
};
const bottom = page => page.evaluate(() => { for (const key of Object.keys(window.previews)) {const h = document.getElementById('preview-' + key); h.scrollTop = h.scrollHeight;} });
const ref = (page, key = 'a') => page.locator('#preview-' + key + ' [data-action-index] .sp-variable-value[href]').last();
const snapshot = page => page.evaluate(() => ({hash: location.hash, catalogPreserved: JSON.stringify(window.catalog) === window.catalogBefore,
    previews: Object.fromEntries(Object.keys(window.previews).map(key => {
        const h = document.getElementById('preview-' + key), cards = [...h.querySelectorAll('[data-action-index]')];
        return [key, {data: window.previews[key].data, diagnostics: window.previews[key].diagnostics, count: h.querySelector('.sp-header-action-count')?.textContent,
            scrollTop: h.scrollTop, height: h.clientHeight, frame: h.getBoundingClientRect().toJSON(),
            cards: cards.map(c => ({id: c.id, index: c.getAttribute('data-action-index'), title: c.querySelector('.sp-action-title')?.textContent})),
            targets: [...h.querySelectorAll('.card[id]')].map(c => ({id: c.id, focused: document.activeElement === c, frame: c.getBoundingClientRect().toJSON(), tabindex: c.getAttribute('tabindex')})),
            refs: [...h.querySelectorAll('.sp-variable-value')].map(c => ({href: c.getAttribute('href'), text: c.lastElementChild?.textContent, html: c.outerHTML})),
            raw: [...h.querySelectorAll('.sp-raw-value')].map(c => c.textContent),
        }];
    }))}));
const assertDocument = (state, fixtures) => {
    assert.equal(state.catalogPreserved, true);
    for (const [key, data] of Object.entries(fixtures)) {
        const actual = state.previews[key]; assert.deepEqual(actual.data, data);
        assert.equal(actual.count, `${data.WFWorkflowActions.length} actions`);
        assert.equal(actual.cards.length, data.WFWorkflowActions.length);
        assert.deepEqual(actual.cards.map(c => c.id), data.WFWorkflowActions.map(a => 'action-' + a.WFWorkflowActionParameters.UUID));
        assert.deepEqual(actual.cards.map(c => c.index), data.WFWorkflowActions.map((_, i) => String(i)));
        assert.equal(actual.cards.at(-1).title, 'Nothing');
    }
};
const assertPreserved = (before, after, fixtures) => {
    assertDocument(before, fixtures); assertDocument(after, fixtures);
    for (const key of Object.keys(fixtures)) {
        assert.deepEqual(after.previews[key].refs, before.previews[key].refs);
        assert.deepEqual(after.previews[key].diagnostics, before.previews[key].diagnostics);
        assert.deepEqual(after.previews[key].raw, before.previews[key].raw);
    }
};
const assertReached = (state, key, id) => {
    const host = state.previews[key], targets = host.targets.filter(t => t.id === id);
    assert.equal(targets.length, 1); assert.equal(targets[0].focused, true, 'Focus must reach the actual producer in the selected preview');
    assert.equal(targets[0].tabindex, '-1');
    const middle = (targets[0].frame.top + targets[0].frame.bottom) / 2;
    assert.ok(middle >= host.frame.top && middle <= host.frame.bottom, 'The selected producer must be in its own visible scrollport');
    assert.equal(state.hash, '', 'Scoped activation must not select a document-wide fragment');
};
const setupPair = async (page, test, options = {}) => {
    test.fixtures = {a: workflow('A'), b: workflow('B', options)};
    await create(page, 'a', test.fixtures.a); await create(page, 'b', test.fixtures.b); await bottom(page);
};
const cases = [
    ['reference-navigation/token-pointer-preserves-unicode-and-modifiers', async (page, test) => {
        test.fixtures = {a: workflow('Single', {token: true})}; await create(page, 'a', test.fixtures.a); await bottom(page);
        test.before = await snapshot(page); test.initialPNG = sha(await page.screenshot({path: resolve(output, 'initial.png'), fullPage: true, caret: 'initial'}));
        assert.match(test.before.previews.a.refs[0].text, /הפקה 😀 e\u0301 \(מפתח😀\) \(Dictionary\)/);
        await ref(page).click(); test.after = await snapshot(page); assertPreserved(test.before, test.after, test.fixtures);
        assertReached(test.after, 'a', 'action-' + uuid(1));
    }],
    ['reference-navigation/independent-previews-pointer', async (page, test) => {
        await setupPair(page, test); test.before = await snapshot(page); await ref(page, 'b').click(); test.after = await snapshot(page);
        assertPreserved(test.before, test.after, test.fixtures); assertReached(test.after, 'b', 'action-' + uuid(1));
        assert.equal(test.after.previews.a.scrollTop, test.before.previews.a.scrollTop);
        assert.equal(test.after.previews.a.targets.some(t => t.focused), false);
        test.openPNG = sha(await page.screenshot({path: resolve(output, 'selected-preview-b.png'), fullPage: true, caret: 'initial'}));
    }],
    ['reference-navigation/independent-previews-keyboard-enter', async (page, test) => {
        await setupPair(page, test); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
        assert.equal(await ref(page, 'b').evaluate(e => e === document.activeElement), true, 'Real Tab must focus the second preview link');
        test.before = await snapshot(page); await page.keyboard.press('Enter'); test.after = await snapshot(page);
        assertPreserved(test.before, test.after, test.fixtures); assertReached(test.after, 'b', 'action-' + uuid(1));
        assert.equal(test.after.previews.a.scrollTop, test.before.previews.a.scrollTop);
    }],
    ['reference-navigation/shortcut-input-is-instance-local', async (page, test) => {
        test.fixtures = {a: workflow('Input A', {input: true}), b: workflow('Input B', {input: true})};
        await create(page, 'a', test.fixtures.a, true); await create(page, 'b', test.fixtures.b, true); await bottom(page);
        test.before = await snapshot(page); await ref(page, 'b').click(); test.after = await snapshot(page);
        assertPreserved(test.before, test.after, test.fixtures); assertReached(test.after, 'b', 'shortcut-input');
        assert.equal(test.after.previews.a.scrollTop, test.before.previews.a.scrollTop);
    }],
    ['reference-navigation/missing-producer-never-falls-back-to-other-preview', async (page, test) => {
        await setupPair(page, test, {producer: 7}); test.before = await snapshot(page); await ref(page, 'b').click(); test.after = await snapshot(page);
        assertPreserved(test.before, test.after, test.fixtures); assert.equal(test.after.hash, '');
        for (const key of ['a', 'b']) { assert.equal(test.after.previews[key].scrollTop, test.before.previews[key].scrollTop); assert.equal(test.after.previews[key].targets.some(t => t.focused), false); }
    }],
    ['reference-navigation/ambiguous-producer-preserves-all-cards', async (page, test) => {
        await setupPair(page, test, {duplicate: true}); test.before = await snapshot(page); await ref(page, 'b').click(); test.after = await snapshot(page);
        assertPreserved(test.before, test.after, test.fixtures); assert.equal(test.after.hash, '');
        assert.equal(test.after.previews.b.targets.filter(t => t.id === 'action-' + uuid(1)).length, 2);
        for (const key of ['a', 'b']) { assert.equal(test.after.previews[key].scrollTop, test.before.previews[key].scrollTop); assert.equal(test.after.previews[key].targets.some(t => t.focused), false); }
    }],
    ['reference-navigation/reload-uses-current-rendered-producer', async (page, test) => {
        await setupPair(page, test); test.fixtures.b = workflow('Reloaded B', {producer: 37, reference: 37});
        test.detached = await page.evaluate(data => {const old = document.querySelector('#preview-b .sp-variable-value'); window.previews.b.load(data); return !old.isConnected;}, test.fixtures.b);
        assert.equal(test.detached, true); await bottom(page); test.before = await snapshot(page); await ref(page, 'b').click(); test.after = await snapshot(page);
        assertPreserved(test.before, test.after, test.fixtures); assertReached(test.after, 'b', 'action-' + uuid(37));
        assert.equal(test.after.previews.a.scrollTop, test.before.previews.a.scrollTop);
    }],
    ['reference-navigation/non-target-and-opaque-values-control', async (page, test) => {
        const opaque = {...outputRef(1), Opaque: 'preserve unknown field'};
        const data = {WFWorkflowName: 'Non-target control', WFWorkflowActions: [textAction(1, 'synthetic source'),
            {WFWorkflowActionIdentifier: 'example.synthetic.navigation', WFWorkflowActionParameters: {UUID: uuid(90), Named: wrap({Type: 'Variable', VariableName: 'CurrentDate'}), Global: wrap({Type: 'CurrentDate'}), Opaque: opaque}}, nothing]};
        test.fixtures = {a: data}; await create(page, 'a', data); test.before = await snapshot(page);
        assert.deepEqual(test.before.previews.a.refs.map(r => [r.href, r.text]), [[null, 'CurrentDate'], [null, 'Current Date']]);
        assert.deepEqual(test.before.previews.a.raw.map(JSON.parse), [opaque]);
        await page.locator('#preview-a .sp-variable-value').first().click(); test.after = await snapshot(page);
        assertPreserved(test.before, test.after, test.fixtures); assert.equal(test.after.hash, '');
        assert.equal(test.after.previews.a.targets.some(t => t.focused), false);
    }],
];
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath}); result.browserVersion = browser.version();
    for (const [id, exercise] of cases) {
        const page = await browser.newPage({viewport: {width: 1100, height: 600}}), test = {id, status: 'INCOMPLETE'};
        page.on('pageerror', error => result.pageErrors.push({id, message: error.message}));
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__navigation_host`);
            await page.evaluate(async () => {window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview; window.catalog = (await import('/src/actions.ts')).actions;
                window.catalogBefore = JSON.stringify(window.catalog); window.previews = {}; window.fixtures = {};});
            await exercise(page, test); test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = String(error.stack ?? error);}
        finally {await page.close(); result.cases.push(test);}
    }
    result.status = result.cases.every(c => c.status === 'PASS') && result.pageErrors.length === 0 ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
} catch (error) {result.status = 'FAILED_HARNESS'; result.error = String(error.stack ?? error);}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    try {result.inputsAfter = hashes(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
        if (!result.sourcesUnchanged) result.status = 'FAIL_SOURCE_MUTATED';}
    catch (error) {result.status = 'FAIL_SOURCE_MUTATED'; result.postflightError = String(error);}
    result.finishedUTC = new Date().toISOString(); await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, cases: result.cases.map(c => ({id: c.id, status: c.status, error: c.error?.split('\n')[0]})), sourcesUnchanged: result.sourcesUnchanged}));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
