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

// Real browser / original renderer. Fixtures are synthetic specimens of the
// compiler's typed List cells, plus explicit malformed/opaque preservation cases.
// No compiler execution or native app acceptance is claimed by this test.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'list-browser-evidence');
await mkdir(output); // Preserve every original attempt; never overwrite a result.
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = value => createHash('sha256').update(value).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const sourcePaths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const sourceHashes = () => Object.fromEntries(sourcePaths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {
    schema: 'preview-list-values-browser/1', startedAt: new Date().toISOString(),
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
const row = (type, value) => ({WFItemType: type, WFValue: value});
const keyed = (key, type, value) => ({WFKey: text(key), ...row(type, value)});
const uuid = '00000000-0000-4000-8000-000000000001';
const listUUID = '00000000-0000-4000-8000-000000000002';
const leaf = keyed('leaf', 0, text('שלום😀 <b>literal</b>'));
const healthy = row(0, text('kept sibling'));
const reference = {WFSerializationType: 'WFTextTokenAttachment', Value: {
    Type: 'ActionOutput', OutputName: 'producer', OutputUUID: uuid,
    Aggrandizements: [{Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: 'key'},
        {Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFDictionaryContentItem'}],
}};
const arrayReference = {WFSerializationType: 'WFTextTokenAttachment', Value: {Type: 'Variable', VariableName: 'items'}};
const mixedToken = {WFSerializationType: 'WFTextTokenString', Value: {
    string: 'אב😀 \uFFFC <b>literal</b>', attachmentsByRange: {'{5, 1}': {Type: 'Variable', VariableName: 'rich'}},
}};
const opaqueRows = [
    {...row(0, text('kept text')), OpaqueRowField: 'must-stay-visible-67096aab'},
    keyed('unexpected list key', 0, text('keyed value')),
    row(1, {...dictionary([leaf]), OpaqueOuter: 'retain-dictionary-envelope'}),
    row(2, {...array([healthy]), OpaqueArray: 'retain-array-envelope'}),
    row(4, {...bool(false), OpaqueBoolean: 'retain-false-envelope'}),
    row(1, {...reference, OpaqueReference: 'retain-reference-envelope'}),
];
const malformedRows = [
    null, 0, false, [],
    {WFItemType: 99, WFValue: {Value: 'unknown-kind', Opaque: true}},
    {WFItemType: 0},
    row(1, {WFSerializationType: 'WFDictionaryFieldValue', Value: {WFDictionaryFieldValueItems: 1}}),
    row(0, {WFSerializationType: 'WFTextTokenAttachment', Value: {
        Type: 'ActionOutput', OutputUUID: uuid, Value: {WFDictionaryFieldValueItems: 1}, Opaque: 'retain-disguised-value',
    }}),
    {WFItemType: 0, WFValue: text('key value'), WFKey: {
        WFSerializationType: 'WFDictionaryFieldValue', Value: {Value: {WFDictionaryFieldValueItems: 1}, OpaqueKey: 'retain-key'},
    }},
];
const unsupportedItems = {WFSerializationType: 'UnknownSyntheticListState', Value: [healthy], Opaque: 'retain-whole-items'};
const fixtures = [
    {id: 'list-values/original-text-and-typed-reference-controls', items: ['legacy text', row(0, text('wrapped text')), row(1, reference), row(2, arrayReference)], raw: [], keys: [], types: [], depths: [], references: ['producer (key) (Dictionary)', 'items'], hrefs: [`#action-${uuid}`, null], itemTexts: ['legacy text', 'wrapped text', 'producer (key) (Dictionary)', 'items']},
    {id: 'list-values/canonical-and-legacy-nested-dictionaries', items: [row(1, dictionary([leaf])), row(1, legacyDictionary([leaf]))], raw: [], keys: ['Item 1', 'leaf', 'Item 2', 'leaf'], types: ['Dictionary', 'Text', 'Dictionary', 'Text'], depths: [0, 1, 0, 1], expand: true},
    {id: 'list-values/nested-array-rich-values', items: [row(2, array([row(3, text('0')), row(4, bool(false)), row(0, mixedToken), row(1, dictionary([leaf])), row(1, legacyDictionary([leaf])), row(2, array([])), row(1, dictionary([]))]))], raw: [], keys: ['Item 1', 'Item 1', 'Item 2', 'Item 3', 'Item 4', 'leaf', 'Item 5', 'leaf', 'Item 6', 'Item 7'], types: ['Array', 'Number', 'Boolean', 'Text', 'Dictionary', 'Text', 'Dictionary', 'Text', 'Array', 'Dictionary'], depths: [0, 1, 1, 1, 1, 2, 1, 2, 1, 1], references: ['rich'], toggles: [false], values: ['0', 'אב😀 rich <b>literal</b>', '0 items'], expand: true},
    {id: 'list-values/booleans-zero-and-empty-text', items: [row(4, bool(true)), row(4, bool(false)), row(3, text('0')), row(0, text('')), ''], raw: [], keys: [], types: [], depths: [], toggles: [true, false], itemTexts: ['', '', '0', '', '']},
    {id: 'list-values/opaque-row-and-value-preservation', items: [...opaqueRows, healthy], raw: opaqueRows, keys: [], types: [], depths: [], lastItem: 'kept sibling'},
    {id: 'list-values/malformed-row-isolation', items: [...malformedRows, healthy], raw: malformedRows, keys: [], types: [], depths: [], lastItem: 'kept sibling'},
    {id: 'list-values/empty-list-count', items: [], raw: [], keys: [], types: [], depths: [], itemTexts: []},
    {id: 'list-values/unsupported-items-container-fallback', items: unsupportedItems, raw: [unsupportedItems], fallback: true},
];

const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-list-browser-'));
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
        window.listTestCatalog = (await import('/src/actions.ts')).actions;
        window.listTestCatalogBefore = JSON.stringify(window.listTestCatalog);
        window.listTestPreview = new ShortcutPreview({selector: '#shortcut-preview', data: {WFWorkflowActions: []}, header: true, meta: false, variables: false});
    });
    for (const fixture of fixtures) {
        const actions = [
            {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid, WFTextActionText: 'producer'}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.list', WFWorkflowActionParameters: {UUID: listUUID, WFItems: fixture.items}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {}},
        ];
        const test = {id: fixture.id, status: 'INCOMPLETE', fixture: actions};
        try {
            const actual = await page.evaluate(actions => {
                const original = JSON.stringify(actions);
                window.listTestPreview.load({WFWorkflowActions: actions});
                const cards = [...document.querySelectorAll('#shortcut-preview .card')];
                const card = cards[1];
                const rows = [...card.querySelectorAll('.tree-row')];
                const list = card.querySelector('.sp-action-list-content');
                const items = list ? [...list.querySelectorAll(':scope > ul > li')] : [];
                const text = node => {
                    const content = node.cloneNode(true);
                    for (const icon of content.querySelectorAll('.sp-action-icon')) icon.remove();
                    return content.textContent;
                };
                const depth = row => {
                    let depth = 0;
                    for (let parent = row.parentElement; parent && parent !== card; parent = parent.parentElement) {
                        if (parent.classList.contains('treeview-item-children')) depth++;
                    }
                    return depth;
                };
                return {
                    sourcePreserved: JSON.stringify(actions) === original,
                    catalogPreserved: JSON.stringify(window.listTestCatalog) === window.listTestCatalogBefore,
                    count: document.querySelector('.sp-header-action-count').textContent,
                    cardCount: cards.length, indices: cards.map(card => card.getAttribute('data-action-index')),
                    cardIDs: cards.map(card => card.id), lastTitle: cards[2]?.querySelector('.sp-action-title')?.textContent,
                    specializedList: Boolean(list), itemCount: items.length, itemTexts: items.map(text),
                    footer: list?.querySelector(':scope > .sp-action-list-footer')?.textContent ?? null,
                    keys: rows.map(row => row.children[0].textContent), types: rows.map(row => row.children[1].textContent),
                    depths: rows.map(depth), values: rows.map(row => text(row.children[2])),
                    raw: [...card.querySelectorAll('.sp-raw-value')].map(node => node.textContent),
                    references: [...card.querySelectorAll('.sp-variable-value')].map(node => node.lastElementChild.textContent),
                    hrefs: [...card.querySelectorAll('.sp-variable-value')].map(node => node.getAttribute('href')),
                    toggles: [...card.querySelectorAll('input[type="checkbox"]')].map(input => input.checked),
                    placeholders: card.querySelectorAll('.sp-placeholder-value').length,
                    htmlElements: card.querySelectorAll('img, script, b').length,
                    diagnostics: window.listTestPreview.diagnostics, html: card.innerHTML,
                };
            }, actions);
            test.actual = actual;
            assert.equal(actual.sourcePreserved, true, 'source JSON must stay byte-exact');
            assert.equal(actual.catalogPreserved, true, 'shared catalog must not be mutated');
            assert.equal(actual.cardCount, 3);
            assert.equal(actual.count, '3 actions');
            assert.deepEqual(actual.indices, ['0', '1', '2']);
            assert.deepEqual(actual.cardIDs, [`action-${uuid}`, `action-${listUUID}`, '']);
            assert.equal(actual.lastTitle, 'Nothing');
            assert.deepEqual(actual.raw, fixture.raw.map(value => JSON.stringify(value, null, 2)));
            assert.equal(actual.specializedList, !fixture.fallback);
            if (fixture.fallback) {
                assert.equal(actual.diagnostics.length, 1);
                assert.equal(actual.diagnostics[0].actionIndex, 1);
                assert.equal(actual.diagnostics[0].code, 'specialized-render-fallback');
                assert.equal(actual.footer, null, 'an unsupported container must not invent a list count');
            } else {
                assert.deepEqual(actual.diagnostics, [], 'one malformed row must not downgrade the whole action');
                assert.equal(actual.itemCount, fixture.items.length);
                assert.equal(actual.footer, `${fixture.items.length} item${fixture.items.length === 1 ? '' : 's'}`);
                assert.deepEqual(actual.keys, fixture.keys);
                assert.deepEqual(actual.types, fixture.types);
                assert.deepEqual(actual.depths, fixture.depths);
                assert.deepEqual(actual.references, fixture.references ?? []);
                assert.deepEqual(actual.toggles, fixture.toggles ?? []);
                assert.equal(actual.placeholders, 0, 'empty values must not become fabricated placeholders');
                if (fixture.hrefs) assert.deepEqual(actual.hrefs, fixture.hrefs);
                if (fixture.itemTexts) assert.deepEqual(actual.itemTexts, fixture.itemTexts);
                if (fixture.lastItem) assert.equal(actual.itemTexts.at(-1), fixture.lastItem);
                if (fixture.values) for (const value of fixture.values) {
                    assert.ok(actual.values.includes(value), `exact value ${JSON.stringify(value)} must remain visible`);
                }
            }
            assert.equal(actual.htmlElements, 0, 'authored markup-looking text must stay text');
            if (fixture.expand) {
                const card = page.locator('[data-action-index="1"]');
                for (const toggle of await card.locator('.treeview-toggle').all()) await toggle.click({timeout: 3000});
                const leaves = card.locator('.tree-row').filter({hasText: 'leafTextשלום😀 <b>literal</b>'});
                assert.equal(await leaves.count(), 2, 'both wrapper variants must retain their leaf');
                test.expandedLeaves = [];
                for (const leaf of await leaves.all()) {
                    await leaf.scrollIntoViewIfNeeded();
                    assert.equal(await leaf.isVisible(), true, 'original treeview must reveal its nested leaf');
                    const visible = await leaf.evaluate(node => {
                        const rect = node.getBoundingClientRect();
                        const clip = node.closest('ul').getBoundingClientRect();
                        return {leaf: rect.toJSON(), scrollport: clip.toJSON(),
                            intersectsScrollport: rect.width > 0 && rect.height > 0 && rect.right > clip.left &&
                                rect.left < clip.right && rect.bottom > clip.top && rect.top < clip.bottom};
                    });
                    assert.equal(visible.intersectsScrollport, true, 'nested leaves must be reachable inside the original list scrollport');
                    test.expandedLeaves.push(visible);
                }
            }
            test.status = 'PASS';
        } catch (error) {
            test.status = 'FAIL';
            test.error = error.stack;
        }
        if (fixture.id.endsWith('nested-array-rich-values') || fixture.id.endsWith('original-text-and-typed-reference-controls')) {
            const name = fixture.id.split('/')[1] + '.png';
            await page.screenshot({path: resolve(output, name), fullPage: true});
            test.screenshot = {path: name, sha256: sha(readFileSync(resolve(output, name)))};
        }
        result.cases.push(test);
    }
    result.status = result.cases.length === 8 && result.cases.every(test => test.status === 'PASS') && result.pageErrors.length === 0 ? 'PASS_ACTUAL_RENDERER' : 'FAIL';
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
