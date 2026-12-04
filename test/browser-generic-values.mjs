import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {browserTestHost} from './helpers/browser-test-host.mjs';

// Exercise the real generic action renderer. Valid wrappers follow the original
// compiler encoders; malformed/opaque fixtures are explicitly synthetic controls.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'generic-browser-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const hashes = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0').filter(Boolean).sort().map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-generic-values-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const text = string => ({WFSerializationType: 'WFTextTokenString', Value: {string}});
const dictionary = items => ({WFSerializationType: 'WFDictionaryFieldValue', Value: {WFDictionaryFieldValueItems: items}});
const legacyDictionary = items => ({WFSerializationType: 'WFDictionaryFieldValue', Value: dictionary(items)});
const array = Value => ({WFSerializationType: 'WFArrayParameterState', Value});
const bool = Value => ({WFSerializationType: 'WFNumberSubstitutableState', Value});
const cell = (WFItemType, WFValue) => ({WFItemType, WFValue});
const keyed = (key, type, value) => ({WFKey: text(key), ...cell(type, value)});
const producerUUID = '00000000-0000-4000-8000-000000000001';
const actionUUID = '00000000-0000-4000-8000-000000000002';
const literal = 'שלום😀 e\u0301 <b>literal</b>';
const leaf = keyed('leaf', 0, text(literal));
const reference = {WFSerializationType: 'WFTextTokenAttachment', Value: {
    Type: 'ActionOutput', OutputName: 'producer', OutputUUID: producerUUID,
    Aggrandizements: [{Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: 'key'},
        {Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFDictionaryContentItem'}],
}};
const mixedToken = {WFSerializationType: 'WFTextTokenString', Value: {
    string: 'אב😀 \uFFFC סוף <b>literal</b>', attachmentsByRange: {'{5, 1}': {Type: 'Variable', VariableName: 'rich'}},
}};
const referenceName = 'producer (key) (Dictionary)';
const opaqueRow = {OpaqueRow: 'retain row <b>text</b>'};
const opaque = [
    {...dictionary([leaf]), OpaqueOuter: 'retain outer'},
    {WFSerializationType: 'WFDictionaryFieldValue', Value: {...dictionary([leaf]), OpaqueInner: 'retain inner'}},
    {WFSerializationType: 'WFDictionaryFieldValue', Value: {WFDictionaryFieldValueItems: [leaf], OpaquePayload: 'retain payload'}},
    {...array([cell(0, text('array leaf'))]), OpaqueArray: 'retain array'},
];
const malformed = [
    {WFSerializationType: 'WFDictionaryFieldValue', Value: {WFSerializationType: 'WFDictionaryFieldValue', Value: {WFDictionaryFieldValueItems: 1}}},
    {WFSerializationType: 'WFArrayParameterState', Value: {notAnArray: true}},
    {WFSerializationType: 'WFDictionaryFieldValue'},
    {WFSerializationType: 'WFDictionaryFieldValue', Value: null},
];
const unsupported = [
    {WFSerializationType: 'OpaqueSerialization', Value: {Value: {WFDictionaryFieldValueItems: [leaf]}}},
    {Value: {Value: {WFDictionaryFieldValueItems: [leaf]}}},
    {WFSerializationType: 'WFDictionaryFieldValue', Value: {Value: {WFDictionaryFieldValueItems: [leaf]}}},
    {WFSerializationType: 'WFTextTokenAttachment', Value: {Type: 'ActionOutput', OutputUUID: producerUUID,
        Value: {WFDictionaryFieldValueItems: [leaf]}, OpaqueReference: 'retain reference payload'}},
];
const fields = values => Object.fromEntries(values.map((value, index) => [`Payload${index + 1}`, value]));
let deepRows = [leaf];
for (let level = 6; level > 0; level--) deepRows = [keyed(`Level ${level}`, 1, legacyDictionary(deepRows))];
const fixtures = [
    {id: 'generic-values/canonical-dictionary', parameters: {Payload: dictionary([leaf, keyed('dynamic', 1, reference), keyed('false', 4, bool(false)), keyed('zero', 3, text('0'))])},
        keys: ['leaf', 'dynamic', 'false', 'zero'], types: ['Text', 'Dictionary', 'Boolean', 'Number'], depths: [0, 0, 0, 0], raw: [],
        references: [referenceName], hrefs: [`#action-${producerUUID}`], toggles: [false], values: [literal, '0'], footers: ['4 items']},
    {id: 'generic-values/original-legacy-dictionary-control', parameters: {Payload: legacyDictionary([leaf])},
        keys: ['leaf'], types: ['Text'], depths: [0], raw: [], values: [literal], footers: ['1 items'], screenshot: true},
    {id: 'generic-values/nested-array-rich-values', parameters: {Payload: array([
        cell(1, dictionary([leaf])), cell(1, legacyDictionary([leaf])),
        cell(2, array([cell(0, mixedToken), cell(4, bool(false)), cell(3, text('0')), cell(1, reference), opaqueRow])),
    ])}, keys: ['Item 1', 'leaf', 'Item 2', 'leaf', 'Item 3', 'Item 1', 'Item 2', 'Item 3', 'Item 4', 'Item 5'],
        types: ['Dictionary', 'Text', 'Dictionary', 'Text', 'Array', 'Text', 'Boolean', 'Number', 'Dictionary', 'object'],
        depths: [0, 1, 0, 1, 0, 1, 1, 1, 1, 1], raw: [opaqueRow], references: ['rich', referenceName], hrefs: [null, `#action-${producerUUID}`],
        toggles: [false], values: [literal, 'אב😀 rich סוף <b>literal</b>', '0'], footers: ['3 items'], expand: true, screenshot: true},
    {id: 'generic-values/opaque-wrapper-preservation', parameters: fields(opaque), keys: [], types: [], depths: [], raw: opaque, footers: []},
    {id: 'generic-values/malformed-container-isolation', parameters: {...fields(malformed), Healthy: dictionary([null, cell(0, text('healthy sibling'))])},
        keys: ['Item 1', 'Item 2'], types: ['object', 'Text'], depths: [0, 0], raw: [...malformed, null], values: ['healthy sibling'], footers: ['2 items']},
    {id: 'generic-values/unsupported-serialization-remains-opaque', parameters: fields(unsupported), keys: [], types: [], depths: [], raw: unsupported, footers: []},
    {id: 'generic-values/empty-containers', parameters: {Single: dictionary([]), Legacy: legacyDictionary([]), Array: array([])},
        keys: [], types: [], depths: [], raw: [], footers: ['0 item', '0 item', '0 item']},
    {id: 'generic-values/reference-and-text-controls', parameters: {Plain: text(literal), Reference: reference, Token: mixedToken},
        keys: [], types: [], depths: [], raw: [], references: [referenceName, 'rich'], hrefs: [`#action-${producerUUID}`, null],
        fullText: [literal, 'אב😀 rich סוף <b>literal</b>'], footers: []},
    {id: 'generic-values/nested-containers-render-once', parameters: {Payload: legacyDictionary(deepRows)},
        keys: ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Level 6', 'leaf'],
        types: ['Dictionary', 'Dictionary', 'Dictionary', 'Dictionary', 'Dictionary', 'Dictionary', 'Text'],
        depths: [0, 1, 2, 3, 4, 5, 6], raw: [], values: [literal], footers: ['1 items'], expectedTableCreations: 1},
];
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-generic-values-'));
const server = await createServer({plugins: [browserTestHost()],root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
let browser;
try {
    await server.listen();
    browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    const page = await browser.newPage({viewport: {width: 1100, height: 1000}});
    page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
    await page.setContent('<!doctype html><html><body><div id="shortcut-preview"></div></body></html>');
    await page.evaluate(async () => {
        const {ShortcutPreview} = await import('/src/main.ts');
        window.genericCatalog = (await import('/src/actions.ts')).actions;
        window.genericCatalogBefore = JSON.stringify(window.genericCatalog);
        window.genericPreview = new ShortcutPreview({selector: '#shortcut-preview', data: {WFWorkflowActions: []}, header: true, meta: false, variables: false});
    });
    for (const fixture of fixtures) {
        const data = {WFWorkflowActions: [
            {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: producerUUID, WFTextActionText: 'producer'}},
            // Deliberately synthetic unknown action: no invented Apple identifier or catalog metadata.
            {WFWorkflowActionIdentifier: 'example.synthetic.opaque-action', WFWorkflowActionParameters: {UUID: actionUUID, ...fixture.parameters}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {}},
        ]};
        const test = {id: fixture.id, status: 'INCOMPLETE', fixture: data};
        try {
            test.actual = await page.evaluate(({data, countTables}) => {
                const before = JSON.stringify(data); let renderError = null;
                let createdTables = 0;
                const originalCreateElement = document.createElement;
                if (countTables) document.createElement = function (tagName, ...arguments_) {
                    if (String(tagName).toLowerCase() === 'table') createdTables++;
                    // Count real DOM allocations, including discarded subtrees;
                    // every call still uses the browser's original implementation.
                    return Reflect.apply(originalCreateElement, this, [tagName, ...arguments_]);
                };
                try {window.genericPreview.load(data);} catch (error) {renderError = error.stack;}
                finally {if (countTables) document.createElement = originalCreateElement;}
                const cards = [...document.querySelectorAll('#shortcut-preview .card')];
                const card = cards.find(card => card.id === 'action-00000000-0000-4000-8000-000000000002');
                const rows = card ? [...card.querySelectorAll('.tree-row')] : [];
                const content = node => {
                    const clone = node.cloneNode(true);
                    for (const icon of clone.querySelectorAll('.sp-action-icon')) icon.remove();
                    return clone.textContent;
                };
                const depth = row => {
                    let count = 0;
                    for (let parent = row.parentElement; parent && parent !== card; parent = parent.parentElement) {
                        if (parent.classList.contains('treeview-item-children')) count++;
                    }
                    return count;
                };
                return {renderError, createdTables: countTables ? createdTables : null,
                    sourcePreserved: JSON.stringify(data) === before && JSON.stringify(window.genericPreview.data) === before,
                    catalogPreserved: JSON.stringify(window.genericCatalog) === window.genericCatalogBefore,
                    cardCount: cards.length, count: document.querySelector('.sp-header-action-count')?.textContent,
                    indices: cards.map(card => card.getAttribute('data-action-index')), IDs: cards.map(card => card.id),
                    lastTitle: cards[2]?.querySelector('.sp-action-title')?.textContent,
                    keys: rows.map(row => row.children[0].textContent), types: rows.map(row => row.children[1].textContent), depths: rows.map(depth),
                    values: rows.map(row => content(row.children[2])),
                    raw: card ? [...card.querySelectorAll('.sp-raw-value')].map(node => node.textContent) : [],
                    references: card ? [...card.querySelectorAll('.sp-variable-value')].map(node => node.lastElementChild.textContent) : [],
                    hrefs: card ? [...card.querySelectorAll('.sp-variable-value')].map(node => node.getAttribute('href')) : [],
                    toggles: card ? [...card.querySelectorAll('input[type="checkbox"]')].map(input => input.checked) : [],
                    booleanLabels: card ? [...card.querySelectorAll('[role="img"]')].map(node => node.getAttribute('aria-label')) : [],
                    footers: card ? [...card.querySelectorAll('.sp-action-list-footer')].map(node => node.textContent) : [],
                    htmlElements: card?.querySelectorAll('img, script, b').length ?? 0, fullText: card ? content(card) : null,
                    diagnostics: window.genericPreview.diagnostics};
            }, {data, countTables: fixture.expectedTableCreations !== undefined});
            const actual = test.actual;
            assert.equal(actual.renderError, null, 'one malformed parameter must not abort the shortcut preview');
            assert.equal(actual.sourcePreserved, true); assert.equal(actual.catalogPreserved, true);
            assert.equal(actual.cardCount, 3); assert.equal(actual.count, '3 actions');
            assert.deepEqual(actual.indices, ['0', '1', '2']);
            assert.deepEqual(actual.IDs, [`action-${producerUUID}`, `action-${actionUUID}`, '']);
            assert.equal(actual.lastTitle, 'Nothing'); assert.deepEqual(actual.diagnostics, []);
            assert.deepEqual(actual.keys, fixture.keys); assert.deepEqual(actual.types, fixture.types); assert.deepEqual(actual.depths, fixture.depths);
            assert.deepEqual(actual.raw, fixture.raw.map(value => JSON.stringify(value, null, 2)));
            assert.deepEqual(actual.references, fixture.references ?? []); assert.deepEqual(actual.hrefs, fixture.hrefs ?? []);
            assert.deepEqual(actual.toggles, fixture.toggles ?? []);
            assert.deepEqual(actual.booleanLabels, (fixture.toggles ?? []).map(value => value ? 'True' : 'False'));
            assert.deepEqual(actual.footers, fixture.footers); assert.equal(actual.htmlElements, 0);
            if (fixture.expectedTableCreations !== undefined) assert.equal(actual.createdTables, fixture.expectedTableCreations,
                'nested containers must not render a discarded copy of each subtree');
            for (const value of fixture.values ?? []) assert.ok(actual.values.includes(value), `exact row value ${JSON.stringify(value)} must remain visible`);
            for (const value of fixture.fullText ?? []) assert.ok(actual.fullText.includes(value), `exact text ${JSON.stringify(value)} must remain visible`);
            if (fixture.expand) {
                const card = page.locator('[data-action-index="1"]');
                for (const toggle of await card.locator('.treeview-toggle').all()) await toggle.click({timeout: 3000});
                const leaves = card.locator('.tree-row').filter({hasText: literal});
                assert.equal(await leaves.count(), 2);
                for (const leaf of await leaves.all()) {await leaf.scrollIntoViewIfNeeded(); assert.equal(await leaf.isVisible(), true);}
                test.expandedLeafCount = await leaves.count();
            }
            test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = error.stack;}
        if (fixture.screenshot) {
            const name = fixture.id.split('/')[1] + '.png';
            await page.screenshot({path: resolve(output, name), fullPage: true});
            test.screenshot = {path: name, sha256: sha(readFileSync(resolve(output, name)))};
        }
        result.cases.push(test);
    }
    result.status = result.cases.length === fixtures.length && result.cases.every(test => test.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = error.stack;}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = hashes(); result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourceBytesPreserved) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedAt = new Date().toISOString();
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, browser: result.browserVersion, sourceBytesPreserved: result.sourceBytesPreserved,
        cases: result.cases.map(test => ({id: test.id, status: test.status, error: test.error}))}, null, 2));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
