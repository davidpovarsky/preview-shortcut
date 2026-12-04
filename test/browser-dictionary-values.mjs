// Focused real-browser regressions for dictionary rows. No DOM or codec mocks.
// PREVIEW_TEST_ROOT selects the original or candidate checkout without changing it.
// PREVIEW_TEST_OUTPUT must be a new output directory; existing evidence is never replaced.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {browserTestHost} from './helpers/browser-test-host.mjs';

const root = resolve(process.env.PREVIEW_TEST_ROOT ?? '.');
assert.ok(process.env.PREVIEW_TEST_OUTPUT, 'PREVIEW_TEST_OUTPUT is required');
const output = resolve(process.env.PREVIEW_TEST_OUTPUT);
await mkdir(output); // Deliberately fail if this original-evidence destination already exists.
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = value => createHash('sha256').update(value).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const sourcePaths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const sourceHashes = () => Object.fromEntries(sourcePaths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {
    schema: 'preview-dictionary-values-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'),
    sourceStatus: git('status', '--porcelain'), inputsBefore: sourceHashes(),
    testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null,
    cases: [], pageErrors: [], status: 'INCOMPLETE',
};

const text = string => ({WFSerializationType: 'WFTextTokenString', Value: {string}});
const dictionary = items => ({WFSerializationType: 'WFDictionaryFieldValue', Value: {WFDictionaryFieldValueItems: items}});
const legacyDictionary = items => ({WFSerializationType: 'WFDictionaryFieldValue', Value: dictionary(items)});
const array = items => ({WFSerializationType: 'WFArrayParameterState', Value: items});
const bool = value => ({WFSerializationType: 'WFNumberSubstitutableState', Value: value});
const row = (key, type, value) => ({WFKey: text(key), WFItemType: type, WFValue: value});
const uuid = '00000000-0000-4000-8000-000000000001';
const leaf = row('leaf', 0, text('שלום😀 <b>literal</b>'));
const healthy = row('healthy', 0, text('kept sibling'));
const reference = {WFSerializationType: 'WFTextTokenAttachment', Value: {
    Type: 'ActionOutput', OutputName: 'producer', OutputUUID: uuid,
    Aggrandizements: [{Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: 'key'},
        {Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFDictionaryContentItem'}],
}};
const arrayReference = {WFSerializationType: 'WFTextTokenAttachment', Value: {Type: 'Variable', VariableName: 'items'}};
const opaqueTrue = {...bool(true), OpaqueExtra: {marker: 'retain-true-שלום😀'}};
const opaqueFalse = {...bool(false), OpaqueExtra: {marker: 'retain-false-67096aab'}};
const outerOpaque = {...dictionary([leaf]), OpaqueOuter: 'retain-outer'};
const innerOpaque = {WFSerializationType: 'WFDictionaryFieldValue', Value: {...dictionary([leaf]), OpaqueInner: 'retain-inner'}};
const arrayOpaque = {...array([leaf]), OpaqueArray: 'retain-array'};
const unknownRow = {WFItemType: 99, WFValue: {Value: 'unknown-kind', Opaque: true}};
const extendedRow = {...row('extended', 0, text('literal')), UnknownRowField: 'retain-whole-row'};
const missingValue = {WFItemType: 0};
const malformedKeyRow = {WFItemType: 0, WFValue: text('kept malformed-key value'), WFKey: {
    WFSerializationType: 'WFDictionaryFieldValue', Value: {Value: {WFDictionaryFieldValueItems: 1}, OpaqueKey: 'keep-malformed-key'},
}};
const opaqueKeyRow = {WFItemType: 0, WFValue: text('kept opaque-key value'), WFKey: {
    WFSerializationType: 'WFDictionaryFieldValue', Value: {Value: {WFDictionaryFieldValueItems: [leaf]}, OpaqueKey: 'keep-opaque-key'},
}};
const wrongSerialization = {WFSerializationType: 'UnknownSyntheticState', Value: true};
const disguisedContainer = {WFSerializationType: 'WFTextTokenAttachment', Value: {
    Type: 'ActionOutput', OutputUUID: uuid, Value: {WFDictionaryFieldValueItems: [leaf]}, Opaque: 'retain-reference-payload',
}};
const mixedToken = {WFSerializationType: 'WFTextTokenString', Value: {
    string: 'אב😀 \uFFFC <b>literal</b>', attachmentsByRange: {'{5, 1}': {Type: 'Variable', VariableName: 'rich'}},
}};
const variableEnvelope = {WFSerializationType: 'WFVariableAttachment', Value: reference.Value};
const legacyEnvelope = {Value: arrayReference.Value};
const variableOpaque = {...variableEnvelope, FuturePayload: {keep: 'שלום'}};
const variableUnknown = {...variableEnvelope, WFSerializationType: 'FutureSerialization'};
const variableMalformed = {...variableEnvelope, Value: {...reference.Value, Extra: false}};
const fixtures = [
    {id: 'dictionary-values/canonical-single-wrapper', rows: [row('nested', 1, dictionary([leaf]))], keys: ['nested', 'leaf'], types: ['Dictionary', 'Text'], depths: [0, 1], raw: [], expand: true},
    {id: 'dictionary-values/legacy-double-wrapper', rows: [row('nested', 1, legacyDictionary([leaf]))], keys: ['nested', 'leaf'], types: ['Dictionary', 'Text'], depths: [0, 1], raw: [], expand: true},
    {id: 'dictionary-values/typed-dictionary-and-array-references', rows: [row('dynamic', 1, reference), row('list', 2, arrayReference)], keys: ['dynamic', 'list'], types: ['Dictionary', 'Array'], depths: [0, 0], raw: [], references: ['producer (key) (Dictionary)', 'items'], hrefs: [`#action-${uuid}`, null]},
    {id: 'dictionary-values/opaque-boolean-and-native-scalars', rows: [row('opaque true', 4, opaqueTrue), row('opaque false', 4, opaqueFalse), row('true', 4, bool(true)), row('false', 4, bool(false)), row('zero', 3, text('0'))], keys: ['opaque true', 'opaque false', 'true', 'false', 'zero'], types: ['Boolean', 'Boolean', 'Boolean', 'Boolean', 'Number'], depths: [0, 0, 0, 0, 0], raw: [opaqueTrue, opaqueFalse], toggles: [true, false], values: ['0']},
    {id: 'dictionary-values/opaque-container-envelopes', rows: [row('outer', 1, outerOpaque), row('inner', 1, innerOpaque), row('array', 2, arrayOpaque), healthy], keys: ['outer', 'inner', 'array', 'healthy'], types: ['Dictionary', 'Dictionary', 'Array', 'Text'], depths: [0, 0, 0, 0], raw: [outerOpaque, innerOpaque, arrayOpaque], values: ['kept sibling']},
    {id: 'dictionary-values/malformed-row-isolation', rows: [null, unknownRow, extendedRow, missingValue, malformedKeyRow, opaqueKeyRow, healthy], keys: ['Item 1', 'Item 2', 'extended', 'Item 4', 'Item 5', 'Item 6', 'healthy'], types: ['object', 'object', 'object', 'object', 'object', 'object', 'Text'], depths: [0, 0, 0, 0, 0, 0, 0], raw: [null, unknownRow, extendedRow, missingValue, malformedKeyRow, opaqueKeyRow], values: ['kept sibling']},
    {id: 'dictionary-values/unsupported-and-empty-values', rows: [row('unknown state', 4, wrongSerialization), row('disguised', 0, disguisedContainer), row('empty', 0, ''), row('null', 0, null)], keys: ['unknown state', 'disguised', 'empty', 'null'], types: ['Boolean', 'Text', 'Text', 'Text'], depths: [0, 0, 0, 0], raw: [wrongSerialization, disguisedContainer, '', null]},
    {id: 'dictionary-values/mixed-nested-array-rich-text', rows: [row('array', 2, array([row('zero', 3, text('0')), row('false', 4, bool(false)), row('token', 0, mixedToken), row('single', 1, dictionary([leaf])), row('double', 1, legacyDictionary([leaf])), row('empty dict', 1, dictionary([])), row('empty array', 2, array([]))]))], keys: ['array', 'zero', 'false', 'token', 'single', 'leaf', 'double', 'leaf', 'empty dict', 'empty array'], types: ['Array', 'Number', 'Boolean', 'Text', 'Dictionary', 'Text', 'Dictionary', 'Text', 'Dictionary', 'Array'], depths: [0, 1, 1, 1, 1, 2, 1, 2, 1, 1], raw: [], references: ['rich'], toggles: [false], values: ['0', 'אב😀 rich <b>literal</b>', '0 items'], expand: true},
    {id: 'dictionary-values/variable-and-legacy-reference-envelopes', rows: [row('variable', 1, variableEnvelope), row('legacy', 2, legacyEnvelope)], keys: ['variable', 'legacy'], types: ['Dictionary', 'Array'], depths: [0, 0], raw: [], references: ['producer (key) (Dictionary)', 'items'], hrefs: ['#action-' + uuid, null]},
    {id: 'dictionary-values/opaque-variable-reference-envelopes', rows: [row('extra', 1, variableOpaque), row('unknown', 2, variableUnknown), row('malformed', 0, variableMalformed), healthy], keys: ['extra', 'unknown', 'malformed', 'healthy'], types: ['Dictionary', 'Array', 'Text', 'Text'], depths: [0, 0, 0, 0], raw: [variableOpaque, variableUnknown, variableMalformed], values: ['kept sibling']},
];

const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-dictionary-browser-'));
const server = await createServer({plugins: [browserTestHost()],root, cacheDir, configFile: false, logLevel: 'error',
    resolve: {alias: {'~': resolve(root, 'src')}},
    server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}},
});
let browser;
try {
    await server.listen();
    browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    const page = await browser.newPage({viewport: {width: 1000, height: 1100}});
    page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
    await page.setContent('<!doctype html><html><body><div id="shortcut-preview"></div></body></html>');
    await page.evaluate(async () => {
        const {ShortcutPreview} = await import('/src/main.ts');
        window.dictionaryTestCatalog = (await import('/src/actions.ts')).actions;
        window.dictionaryTestCatalogBefore = JSON.stringify(window.dictionaryTestCatalog);
        window.dictionaryTestPreview = new ShortcutPreview({selector: '#shortcut-preview', data: {WFWorkflowActions: []}, header: true, meta: false, variables: false});
    });
    for (const fixture of fixtures) {
        const actions = [
            {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid, WFTextActionText: 'producer'}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.dictionary', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000002', WFItems: dictionary(fixture.rows)}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {}},
        ];
        const test = {id: fixture.id, status: 'INCOMPLETE', fixture: actions};
        try {
            const actual = await page.evaluate(actions => {
                const original = JSON.stringify(actions);
                window.dictionaryTestPreview.load({WFWorkflowActions: actions});
                const cards = [...document.querySelectorAll('#shortcut-preview .card')];
                const card = cards[1];
                const rows = [...card.querySelectorAll('.tree-row')];
                const depth = row => {
                    let depth = 0;
                    for (let parent = row.parentElement; parent && parent !== card; parent = parent.parentElement) {
                        if (parent.classList.contains('treeview-item-children')) depth++;
                    }
                    return depth;
                };
                return {
                    sourcePreserved: JSON.stringify(actions) === original,
                    catalogPreserved: JSON.stringify(window.dictionaryTestCatalog) === window.dictionaryTestCatalogBefore,
                    count: document.querySelector('.sp-header-action-count').textContent,
                    cardCount: cards.length, indices: cards.map(card => card.getAttribute('data-action-index')),
                    lastTitle: cards[2]?.querySelector('.sp-action-title')?.textContent,
                    keys: rows.map(row => row.children[0].textContent), depths: rows.map(depth),
                    types: rows.map(row => row.children[1].textContent),
                    values: rows.map(row => {
                        const content = row.children[2].cloneNode(true);
                        for (const icon of content.querySelectorAll('.sp-action-icon')) icon.remove();
                        return content.textContent;
                    }),
                    raw: [...card.querySelectorAll('.sp-raw-value')].map(node => node.textContent),
                    references: [...card.querySelectorAll('.sp-variable-value')].map(node => node.lastElementChild.textContent),
                    hrefs: [...card.querySelectorAll('.sp-variable-value')].map(node => node.getAttribute('href')),
                    toggles: [...card.querySelectorAll('input[type="checkbox"]')].map(input => input.checked),
                    htmlElements: card.querySelectorAll('img, script, b').length,
                    diagnostics: window.dictionaryTestPreview.diagnostics,
                    html: card.innerHTML,
                };
            }, actions);
            test.actual = actual;
            assert.equal(actual.sourcePreserved, true, 'source JSON must stay byte-exact');
            assert.equal(actual.catalogPreserved, true, 'shared catalog must not be mutated');
            assert.equal(actual.cardCount, 3);
            assert.equal(actual.count, '3 actions');
            assert.deepEqual(actual.indices, ['0', '1', '2']);
            assert.equal(actual.lastTitle, 'Nothing');
            assert.deepEqual(actual.diagnostics, [], 'a malformed row must not downgrade the whole action');
            assert.deepEqual(actual.keys, fixture.keys);
            assert.deepEqual(actual.types, fixture.types);
            assert.deepEqual(actual.depths, fixture.depths);
            assert.deepEqual(actual.raw, fixture.raw.map(value => JSON.stringify(value, null, 2)));
            assert.deepEqual(actual.references, fixture.references ?? []);
            assert.deepEqual(actual.toggles, fixture.toggles ?? []);
            if (fixture.hrefs) assert.deepEqual(actual.hrefs, fixture.hrefs);
            if (fixture.values) for (const value of fixture.values) {
                assert.ok(actual.values.includes(value), `exact value ${JSON.stringify(value)} must remain visible`);
            }
            assert.equal(actual.htmlElements, 0, 'authored markup-looking text must stay text');
            if (fixture.expand) {
                const card = page.locator('[data-action-index="1"]');
                for (const toggle of await card.locator('.treeview-toggle').all()) await toggle.click({timeout: 3000});
                const leaves = card.locator('.tree-row').filter({hasText: 'leafTextשלום😀 <b>literal</b>'});
                assert.ok(await leaves.count() > 0, 'nested leaf must exist');
                for (const leaf of await leaves.all()) assert.equal(await leaf.isVisible(), true, 'original treeview expands its nested leaf');
                test.expandedLeafCount = await leaves.count();
            }
            test.status = 'PASS';
        } catch (error) {
            test.status = 'FAIL';
            test.error = error.stack;
        }
        if (fixture.id.endsWith('mixed-nested-array-rich-text') || fixture.id.endsWith('typed-dictionary-and-array-references')) {
            const name = fixture.id.split('/')[1] + '.png';
            await page.screenshot({path: resolve(output, name), fullPage: true});
            test.screenshot = {path: name, sha256: sha(readFileSync(resolve(output, name)))};
        }
        result.cases.push(test);
    }
    result.status = result.cases.length === fixtures.length && result.cases.every(test => test.status === 'PASS') && result.pageErrors.length === 0 ? 'PASS_ACTUAL_RENDERER' : 'FAIL';
} catch (error) {
    result.status = 'FAIL_SETUP';
    result.error = error.stack;
} finally {
    if (browser) await browser.close();
    await server.close();
    await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = sourceHashes();
    result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourceBytesPreserved) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedAt = new Date().toISOString();
    result.exitCode = result.status === 'PASS_ACTUAL_RENDERER' ? 0 : 1;
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, exitCode: result.exitCode, sourceBytesPreserved: result.sourceBytesPreserved, cases: result.cases.map(test => ({id: test.id, status: test.status, error: test.error}))}, null, 2));
    process.exitCode = result.exitCode;
}
