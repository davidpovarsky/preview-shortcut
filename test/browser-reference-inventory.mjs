import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'reference-inventory-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const hashes = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort().map(p => [p, sha(readFileSync(resolve(root, p)))]));
const result = {schema: 'preview-reference-inventory-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceStatus: git('status', '--porcelain'), testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    inputsBefore: hashes(), cases: [], pageErrors: [], status: 'INCOMPLETE'};
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE);
const executablePath = process.env.CHROMIUM_EXECUTABLE;
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-reference-inventory-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'reference-inventory-host', configureServer(server) { server.middlewares.use((request, response, next) => {
        if (request.url !== '/__inventory') return next();
        response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
        response.end('<!doctype html><html><body><form id="host-form"><main style="display:grid;grid-template-columns:1fr 1fr;gap:16px"><div id="preview-a" style="position:relative;height:650px;overflow:auto"></div><div id="preview-b" style="position:relative;height:650px;overflow:auto"></div></main></form></body></html>');
    }); }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const named = 'משתנה 😀 e\u0301 <b>literal</b>';
const wrap = Value => ({WFSerializationType: 'WFTextTokenAttachment', Value});
const outputRef = n => wrap({Type: 'ActionOutput', OutputName: 'פלט 😀', OutputUUID: uuid(n),
    Aggrandizements: [{Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFDictionaryContentItem'}]});
const variable = () => wrap({Type: 'Variable', VariableName: named});
const action = (id, index, params = {}) => ({WFWorkflowActionIdentifier: 'is.workflow.actions.' + id, WFWorkflowActionParameters: {UUID: uuid(index), ...params}});
const token = () => ({WFSerializationType: 'WFTextTokenString', Value: {string: 'אב😀 \uFFFC \uFFFC',
    attachmentsByRange: {'{5, 1}': variable().Value, '{7, 1}': outputRef(1).Value}}});
const fixture = (name = 'Nested references') => ({WFWorkflowName: name, WFWorkflowTypes: [], WFWorkflowImportQuestions: [], WFWorkflowActions: [
    action('gettext', 1, {WFTextActionText: 'source', CustomOutputName: 'פלט 😀'}),
    action('setvariable', 2, {WFVariableName: named, WFInput: outputRef(1)}),
    action('conditional', 3, {GroupingIdentifier: 'if-original', WFControlFlowMode: 0, WFCondition: 100, WFInput: variable()}),
    action('repeat.count', 4, {GroupingIdentifier: 'repeat-original', WFControlFlowMode: 0, WFRepeatCount: 2}),
    action('dictionary', 5, {WFItems: {Value: {WFDictionaryFieldValueItems: [
        {WFKey: 'רשימה', WFItemType: 2, WFValue: {WFSerializationType: 'WFArrayParameterState', Value: [
            {WFItemType: 0, WFValue: outputRef(1)}, {WFItemType: 0, WFValue: token()},
        ]}},
    ]}}}),
    action('repeat.count', 6, {GroupingIdentifier: 'repeat-original', WFControlFlowMode: 2}),
    action('conditional', 7, {GroupingIdentifier: 'if-original', WFControlFlowMode: 1}),
    action('appendvariable', 8, {WFVariableName: named, WFInput: wrap({Type: 'CurrentDate'})}),
    action('conditional', 9, {GroupingIdentifier: 'if-original', WFControlFlowMode: 2}),
    action('getvariable', 10, {WFVariable: variable()}),
    action('nothing', 11),
]});
const create = async (page, data, key = 'a', options = {}) => {
    await page.evaluate(({data, key, options}) => {
        window.fixtures[key] = JSON.parse(JSON.stringify(data));
        window.previews[key] = new window.ShortcutPreview({selector: '#preview-' + key, data, header: true, meta: true, variables: true,
            framework7: window.previews.a?.framework7, ...options});
    }, {data, key, options});
};
const preserved = async page => {
    const actual = await page.evaluate(() => ({catalog: JSON.stringify(window.catalog) === window.catalogBefore, submissions: window.submissions,
        previews: Object.keys(window.previews).map(key => {
            const h = document.querySelector('#preview-' + key), data = window.previews[key].data;
            return {data, fixture: window.fixtures[key], indices: [...h.querySelectorAll('.card[data-action-index]')].filter(c => c.closest('.sp-container') === h.querySelector(':scope > .sp-container')).map(c => +c.dataset.actionIndex),
                count: h.querySelector('.sp-header-action-count').textContent};
        })}));
    assert.equal(actual.catalog, true); assert.equal(actual.submissions, 0);
    for (const p of actual.previews) {assert.deepEqual(p.data, p.fixture); assert.deepEqual(p.indices, p.data.WFWorkflowActions.map((_, i) => i)); assert.equal(p.count, p.indices.length + ' actions');}
};
const panel = (page, key = 'a') => page.locator('#preview-' + key + ' .sp-variables-container .sp-reference-inventory');
const detail = (page, key = 'a') => page.locator('#preview-' + key + ' .sp-modal .sp-reference-inventory');
const snap = loc => loc.evaluate(root => ({
    entries: [...root.querySelectorAll('.sp-reference-entry')].map(e => ({kind: e.dataset.referenceKind, name: e.querySelector('.sp-reference-name').textContent,
        status: e.querySelector('.sp-reference-status').textContent, producers: [...e.querySelectorAll('[data-reference-role="producer"]')].map(b => +b.dataset.referenceAction),
        occurrences: [...e.querySelectorAll('[data-reference-source-index]')].map(o => ({index: +o.dataset.referenceSourceIndex, path: o.dataset.referencePath,
            type: o.dataset.referenceType, role: o.dataset.referenceRole, context: o.querySelector('.sp-reference-context')?.textContent ?? '', text: o.textContent}))})),
    uninspected: [...root.querySelectorAll('.sp-reference-uninspected [data-reference-path]')].map(e => e.dataset.referencePath),
    text: root.textContent,
}));
const openVariables = (page, key = 'a') => page.locator('#preview-' + key + ' .sp-show-variables').click();
const openDetails = (page, key = 'a') => page.locator('#preview-' + key + ' .sp-open-details').click();
const cases = [
    ['inventory/nested-token-dictionary-uses-and-shared-panels', async (page, record) => {
        await create(page, fixture()); await openVariables(page);
        record.variables = await snap(panel(page)); record.details = await snap(detail(page));
        assert.deepEqual(record.details, record.variables);
        const entries = record.variables.entries, v = entries.find(e => e.kind === 'named'), out = entries.find(e => e.kind === 'output');
        assert.equal(v.name, named); assert.deepEqual(v.occurrences.filter(o => o.role === 'write').map(o => o.index), [1, 7]);
        assert.deepEqual(v.occurrences.filter(o => o.role === 'use').map(o => o.index), [2, 4, 9]);
        assert.deepEqual(out.producers, [0]); assert.equal(out.occurrences.length, 3);
        const nested = out.occurrences.find(o => o.index === 4 && !o.path.includes('attachmentsByRange'));
        assert.equal(nested.path, '/WFItems/Value/WFDictionaryFieldValueItems/0/WFValue/Value/0/WFValue');
        assert.match(nested.context, /If.*Repeat/); assert.match(nested.text, /Dictionary/);
        assert.ok(v.occurrences.some(o => o.path.endsWith('/attachmentsByRange/{5, 1}')));
        assert.match(v.occurrences.find(o => o.index === 7).context, /Otherwise/);
        assert.ok(entries.some(e => e.kind === 'dynamic' && e.name === 'Current Date'));
        assert.equal(await panel(page).locator('b').count(), 0);
        record.screenshotSHA256 = sha(await page.screenshot({path: resolve(output, 'inventory.png'), fullPage: true}));
    }],
    ['inventory/keyboard-use-navigation-and-instance-isolation', async (page, record) => {
        await create(page, fixture('A')); await create(page, fixture('B'), 'b'); await openVariables(page, 'b');
        const entry = panel(page, 'b').locator('.sp-reference-entry[data-reference-kind="output"]');
        await entry.locator('summary').click();
        const button = entry.locator('[data-reference-source-index="4"] [data-reference-role="source"]').first();
        await button.focus(); await page.keyboard.press('Enter');
        record.actual = await page.evaluate(() => ({focused: document.activeElement?.getAttribute('data-action-index'),
            owner: document.activeElement?.closest('.sp-preview')?.id, hash: location.hash,
            expanded: document.querySelector('#preview-b .sp-show-variables').getAttribute('aria-expanded'),
            other: document.querySelector('#preview-a').scrollTop}));
        assert.deepEqual(record.actual, {focused: '4', owner: 'preview-b', hash: '', expanded: 'false', other: 0});
    }],
    ['inventory/details-producer-navigation-closes-own-dialog', async (page, record) => {
        await create(page, fixture()); await openDetails(page);
        const entry = detail(page).locator('.sp-reference-entry[data-reference-kind="output"]'); await entry.locator('summary').click();
        await entry.locator('[data-reference-role="producer"]').focus(); await page.keyboard.press('Space');
        record.actual = await page.evaluate(() => ({focused: document.activeElement?.getAttribute('data-action-index'),
            expanded: document.querySelector('.sp-open-details').getAttribute('aria-expanded'), display: getComputedStyle(document.querySelector('.sp-modal')).display, hash: location.hash}));
        assert.deepEqual(record.actual, {focused: '0', expanded: 'false', display: 'none', hash: ''});
    }],
    ['inventory/ambiguous-missing-producers-and-all-write-occurrences', async (page, record) => {
        const data = fixture(); data.WFWorkflowActions.splice(1, 0, action('gettext', 1, {WFTextActionText: 'duplicate identity'}));
        data.WFWorkflowActions.push(action('setvariable', 20, {WFVariableName: named, WFInput: outputRef(999)}));
        await create(page, data); record.actual = await snap(panel(page));
        const outputs = record.actual.entries.filter(e => e.kind === 'output');
        assert.equal(outputs.length, 2); assert.deepEqual(outputs.map(e => e.producers), [[], []]);
        assert.match(outputs[0].status, /2 matching producers/); assert.match(outputs[1].status, /No matching producer/);
        const v = record.actual.entries.find(e => e.kind === 'named'); assert.equal(v.occurrences.filter(o => o.role === 'write').length, 3);
    }],
    ['inventory/opaque-and-malformed-values-do-not-invent-uses', async (page, record) => {
        const data = fixture(); data.WFWorkflowActions = [action('gettext', 1, {WFTextActionText: 'source'}),
            {WFWorkflowActionIdentifier: 'example.synthetic.opaque', WFWorkflowActionParameters: {
                UUID: uuid(2), Opaque: {...outputRef(1), Extra: 'keep'}, Unknown: {WFSerializationType: 'Unknown', Value: {Nested: outputRef(1)}},
                BadToken: {...token(), Value: {...token().Value, string: 'short'}},
            }}, action('nothing', 3)];
        await create(page, data); record.actual = await snap(panel(page));
        assert.deepEqual(record.actual.entries, []); assert.deepEqual(record.actual.uninspected, ['/Opaque', '/Unknown', '/BadToken']);
        assert.equal(await page.locator('#preview-a .card .sp-raw-value').count(), 3);
    }],
    ['inventory/group-diagnostics-and-menu-branch-context', async (page, record) => {
        const data = fixture(); data.WFWorkflowActions = [
            action('choosefrommenu', 1, {GroupingIdentifier: 'menu', WFControlFlowMode: 0, WFMenuPrompt: 'בחר', WFMenuItems: ['אפשרות']}),
            action('choosefrommenu', 2, {GroupingIdentifier: 'menu', WFControlFlowMode: 1, WFMenuItemTitle: 'אפשרות 😀'}),
            action('getvariable', 3, {WFVariable: variable()}), action('nothing', 4)];
        await create(page, data); record.actual = await snap(panel(page));
        const use = record.actual.entries[0].occurrences[0];
        assert.match(use.context, /Choose from Menu.*Menu Item/);
        assert.match(use.text, /Group needs review/);
        const diagnostics = await page.evaluate(() => window.previews.a.diagnostics);
        assert.ok(diagnostics.some(d => d.code === 'unclosed-group'));
    }],
    ['inventory/reload-uses-current-actions-and-path-escaping', async (page, record) => {
        await create(page, fixture());
        const data = {WFWorkflowName: 'Reloaded', WFWorkflowActions: [action('gettext', 50, {WFTextActionText: 'new'}),
            {WFWorkflowActionIdentifier: 'example.synthetic.nested', WFWorkflowActionParameters: {UUID: uuid(51), 'a/b~c': [outputRef(50), outputRef(50)]}}, action('nothing', 52)]};
        await page.evaluate(data => {window.previews.a.load(data); window.fixtures.a = JSON.parse(JSON.stringify(data));}, data);
        record.actual = await snap(panel(page)); assert.equal(record.actual.entries.length, 1);
        assert.deepEqual(record.actual.entries[0].occurrences.map(o => o.path), ['/a~1b~0c/0', '/a~1b~0c/1']);
        assert.deepEqual(record.actual.entries[0].producers, [0]); assert.equal(record.actual.text.includes(named), false);
    }],
    ['inventory/delta-legacy-uuid-alias-and-conflicting-identities', async (page, record) => {
        const data = {WFWorkflowName: 'Identity aliases', WFWorkflowActions: [
            action('gettext', 1, {WFTextActionText: 'first'}), action('gettext', 2, {WFTextActionText: 'second'}),
            action('showresult', 3, {Text: wrap({Type: 'ActionOutput', OutputName: 'Alias', UUID: uuid(1)})}),
            action('showresult', 4, {Text: wrap({Type: 'ActionOutput', OutputName: 'Conflict', OutputUUID: uuid(1), UUID: uuid(2)})}),
            action('nothing', 5),
        ]};
        await create(page, data); record.actual = await snap(panel(page));
        const alias = record.actual.entries.find(e => e.occurrences.some(o => o.index === 2));
        const conflict = record.actual.entries.find(e => e.occurrences.some(o => o.index === 3));
        assert.notEqual(alias, conflict); assert.deepEqual(alias.producers, [0]); assert.deepEqual(conflict.producers, []);
        assert.match(conflict.status, /Conflicting output identities/);
    }],
    ['inventory/delta-dynamic-properties-and-prompts-remain-visible', async (page, record) => {
        const data = {WFWorkflowName: 'Dynamic properties', WFWorkflowActions: [
            action('showresult', 1, {Text: wrap({Type: 'DeviceDetails', PropertyName: 'Device Name'})}),
            action('showresult', 2, {Text: wrap({Type: 'Ask', Prompt: 'בחר 😀'})}),
            action('nothing', 3),
        ]};
        await create(page, data); record.actual = await snap(panel(page));
        assert.equal(record.actual.entries.length, 2);
        assert.match(record.actual.entries[0].occurrences[0].text, /Property: Device Name/);
        assert.match(record.actual.entries[1].occurrences[0].text, /בחר 😀/);
    }],
    ['inventory/presentation-narrow-rtl-keyboard-tab', async (page, record) => {
        await page.setViewportSize({width: 390, height: 844}); await page.emulateMedia({colorScheme: 'dark'});
        await page.evaluate(() => {document.querySelector('main').style.display = 'block'; document.getElementById('preview-b').style.display = 'none';});
        await create(page, fixture('קיצור 😀')); await openVariables(page);
        const entry = panel(page).locator('.sp-reference-entry[data-reference-kind="output"]');
        await entry.locator('summary').click(); await entry.locator('summary').focus(); await page.keyboard.press('Tab');
        assert.equal(await entry.locator('[data-reference-role="producer"]').evaluate(e => e === document.activeElement), true);
        record.geometry = await page.locator('.sp-variables-container').evaluate(e => ({left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right,
            scrollWidth: e.scrollWidth, width: e.clientWidth, viewport: document.documentElement.clientWidth}));
        assert.ok(record.geometry.left >= 0 && record.geometry.right <= record.geometry.viewport);
        assert.ok(record.geometry.scrollWidth <= record.geometry.width + 1, 'Long occurrence paths must wrap inside the panel');
        record.screenshotSHA256 = sha(await page.screenshot({path: resolve(output, 'inventory-narrow-dark.png'), fullPage: true}));
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-action-index')), '0');
    }],
    ['inventory/peer-nested-preview-controls-remain-instance-local', async (page, record) => {
        await create(page, fixture('Outer'));
        await page.evaluate(() => {
            const host = document.createElement('div'); host.id = 'preview-nested';
            document.querySelector('#preview-a > .sp-container').prepend(host);
        });
        await create(page, fixture('Nested'), 'nested');
        const outer = page.locator('#preview-a > .sp-container');
        await outer.locator(':scope > .sp-open-details').focus(); await page.keyboard.press('Enter');
        const entry = outer.locator(':scope > .sp-modal .sp-reference-entry[data-reference-kind="output"]');
        await entry.locator('summary').click(); await entry.locator('[data-reference-role="producer"]').focus(); await page.keyboard.press('Enter');
        record.details = await page.evaluate(() => ({
            outer: document.querySelector('#preview-a > .sp-container > .sp-open-details').getAttribute('aria-expanded'),
            nested: document.querySelector('#preview-nested .sp-open-details').getAttribute('aria-expanded'),
            owner: document.activeElement?.closest('.sp-preview')?.id,
        }));
        const outerVariables = outer.locator(':scope > div > .sp-show-variables');
        await outerVariables.focus(); await page.keyboard.press('Enter');
        const variableEntry = outer.locator(':scope > div > .sp-variables-container .sp-reference-entry[data-reference-kind="output"]');
        await variableEntry.locator('summary').click(); await variableEntry.locator('[data-reference-role="producer"]').focus(); await page.keyboard.press('Enter');
        record.variables = await page.evaluate(() => ({
            outer: document.querySelector('#preview-a > .sp-container > div > .sp-show-variables').getAttribute('aria-expanded'),
            nested: document.querySelector('#preview-nested .sp-show-variables').getAttribute('aria-expanded'),
            owner: document.activeElement?.closest('.sp-preview')?.id,
        }));
        assert.deepEqual(record.details, {outer: 'false', nested: 'false', owner: 'preview-a'});
        assert.deepEqual(record.variables, {outer: 'false', nested: 'false', owner: 'preview-a'});
    }],
    ['inventory/legacy-variable-toggle-and-disabled-option-controls', async page => {
        const data = fixture(); await create(page, data);
        const names = () => page.locator('#preview-a .sp-variables-container .sp-variable-value').evaluateAll(items => items.map(e => e.lastElementChild.textContent));
        assert.deepEqual(await names(), [named]); await openVariables(page);
        assert.equal(await page.locator('#preview-a .sp-show-variables').getAttribute('aria-expanded'), 'true'); await openVariables(page);
        assert.equal(await page.locator('#preview-a .sp-show-variables').getAttribute('aria-expanded'), 'false');
        await create(page, data, 'b', {variables: false}); assert.equal(await page.locator('#preview-b .sp-show-variables').count(), 0);
        assert.equal(await page.locator('#preview-b .card[data-action-index]').count(), data.WFWorkflowActions.length);
    }],
];
const selected = process.env.PREVIEW_CASE_FILTER ? cases.filter(([id]) => id.startsWith(process.env.PREVIEW_CASE_FILTER)) : cases;
result.selectedCaseIDs = selected.map(([id]) => id);
if (!selected.length) throw new Error("No selected cases");
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath}); result.browserVersion = browser.version();
    for (const [id, exercise] of selected) {
        const page = await browser.newPage({viewport: {width: 1280, height: 850}}); page.setDefaultTimeout(2500);
        const record = {id, status: 'INCOMPLETE'};
        page.on('pageerror', error => result.pageErrors.push({id, message: error.message}));
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__inventory`);
            await page.evaluate(async () => {window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                window.catalog = (await import('/src/actions.ts')).actions; window.catalogBefore = JSON.stringify(window.catalog);
                window.previews = {}; window.fixtures = {}; window.submissions = 0;
                document.getElementById('host-form').addEventListener('submit', event => {event.preventDefault(); window.submissions++;});
            });
            await exercise(page, record); await preserved(page); record.status = 'PASS';
        } catch (error) {record.status = 'FAIL'; record.error = String(error.stack ?? error);}
        finally {await page.close(); result.cases.push(record);}
    }
    result.status = result.cases.every(c => c.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
} catch (error) {result.status = 'FAILED_HARNESS'; result.error = String(error.stack ?? error);}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = hashes(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourcesUnchanged) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedUTC = new Date().toISOString(); await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n', {flag: 'wx'});
    console.log(JSON.stringify({status: result.status, sourcesUnchanged: result.sourcesUnchanged, cases: result.cases.map(c => ({id: c.id, status: c.status, error: c.error?.split('\n')[0]}))}));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
