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

// The original renderer distinguishes system references by Type. An authored
// name that happens to resemble a global must retain its exact spelling.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'reference-name-browser-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const hashes = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort().map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-reference-names-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const names = ['Ask', 'CurrentDate', 'DeviceDetails', 'ShortcutInput'];
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const wrap = Value => ({WFSerializationType: 'WFTextTokenAttachment', Value});
const token = attachment => ({WFSerializationType: 'WFTextTokenString', Value: {
    string: 'אב😀 \uFFFC סוף <b>literal</b>', attachmentsByRange: {'{5, 1}': attachment},
}});
const fields = values => Object.fromEntries(values.map((value, i) => ['Payload' + (i + 1), value]));
// Deliberately synthetic generic action: no invented Apple identifier/metadata.
const generic = parameters => ({WFWorkflowActionIdentifier: 'example.synthetic.reference-name', WFWorkflowActionParameters: {UUID: uuid(10), ...parameters}});
const producer = (name, i) => ({WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid(i + 1), CustomOutputName: name, WFTextActionText: 'synthetic producer'}});
const setter = (WFVariableName, i) => ({WFWorkflowActionIdentifier: 'is.workflow.actions.setvariable', WFWorkflowActionParameters: {UUID: uuid(i + 1), WFVariableName, WFInput: 'synthetic input'}});
const nothing = {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {}};
const globals = ['CurrentDate', 'DeviceDetails', 'ExtensionInput', 'Clipboard'];
const globalNames = ['Current Date', 'Device Details', 'Shortcut Input', 'Clipboard'];
const globalHrefs = [null, null, '#shortcut-input', null];
const prompt = 'בחר😀 e\u0301 <b>literal</b>';
const authored = 'שלום😀 e\u0301 <b>literal</b>';
const key = 'מפתח e\u0301 😀 %';
const modifiedOutput = wrap({Type: 'ActionOutput', OutputName: 'result', OutputUUID: uuid(1), Aggrandizements: [
    {Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: key},
    {Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFDictionaryContentItem'},
]});
const opaque = [
    wrap({Type: 'Variable', VariableName: 'Ask', Opaque: 'retain every field'}),
    {...wrap({Type: 'ActionOutput', OutputName: 'CurrentDate', OutputUUID: uuid(1)}), OpaqueWrapper: authored},
    {WFSerializationType: 'WFTextTokenString', Value: {string: '😀\uFFFC', attachmentsByRange: {'{1, 1}': {Type: 'Variable', VariableName: 'DeviceDetails'}}}},
];
const fixtures = [
    {id: 'reference-names/named-variables-keep-global-spellings', actions: [generic(fields(names.map(VariableName => wrap({Type: 'Variable', VariableName})))), nothing], references: names},
    {id: 'reference-names/action-outputs-keep-authored-names', actions: [...names.map(producer), generic(fields(names.map((OutputName, i) => wrap({Type: 'ActionOutput', OutputName, OutputUUID: uuid(i + 1)})))), nothing], references: names, hrefs: names.map((_, i) => '#action-' + uuid(i + 1)), screenshot: true},
    {id: 'reference-names/mixed-token-names-preserve-utf16', actions: [generic(fields(names.map(VariableName => token({Type: 'Variable', VariableName})))), nothing], references: names, fullText: names.map(name => `אב😀 ${name} סוף <b>literal</b>`)},
    {id: 'reference-names/variable-inventory-keeps-authored-names', variables: true,
        // Duplicate declaration remains a real action; only the original name
        // inventory is deduplicated. This case qualifies DOM names, not opening.
        actions: [...names.map(setter), setter(names[0], 4), nothing], references: [], panelNames: names},
    {id: 'reference-names/ask-label-uses-proven-type', actions: [generic({Direct: wrap({Type: 'Ask', Prompt: prompt}), Token: token({Type: 'Ask', Prompt: prompt})}), nothing], references: [`Ask Each Time: "${prompt}"`, `Ask Each Time: "${prompt}"`]},
    {id: 'reference-names/system-global-type-controls', actions: [generic(fields([...globals.map(Type => wrap({Type})), ...globals.map(Type => token({Type}))])), nothing], references: [...globalNames, ...globalNames], hrefs: [...globalHrefs, ...globalHrefs]},
    {id: 'reference-names/authored-unicode-and-modifiers-control', actions: [producer('result', 0), generic({Output: modifiedOutput, Named: wrap({Type: 'Variable', VariableName: authored}), TrailingSpace: wrap({Type: 'Variable', VariableName: 'CurrentDate '})}), nothing], references: [`result (${key}) (Dictionary)`, authored, 'CurrentDate '], hrefs: ['#action-' + uuid(1), null, null], screenshot: true},
    {id: 'reference-names/opaque-attachments-remain-raw', actions: [producer('result', 0), generic(fields(opaque)), nothing], references: [], raw: opaque},
];
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-reference-names-'));
const server = await createServer({plugins: [browserTestHost()],root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}}, server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version(); const page = await browser.newPage({viewport: {width: 1100, height: 1000}});
    page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
    await page.setContent('<!doctype html><html><body><div id="shortcut-preview"></div></body></html>');
    await page.evaluate(async () => {
        const {ShortcutPreview} = await import('/src/main.ts');
        window.referenceCatalog = (await import('/src/actions.ts')).actions;
        window.referenceCatalogBefore = JSON.stringify(window.referenceCatalog);
        window.referencePreview = new ShortcutPreview({selector: '#shortcut-preview', data: {WFWorkflowActions: []}, header: true, meta: false, variables: false});
    });
    for (const fixture of fixtures) {
        const data = {WFWorkflowActions: fixture.actions}; const test = {id: fixture.id, status: 'INCOMPLETE', fixture: data};
        try {
            test.actual = await page.evaluate(({data, variables}) => {
                const original = JSON.stringify(data); window.referencePreview.variables = variables; window.referencePreview.load(data);
                const cards = [...document.querySelectorAll('#shortcut-preview .card')];
                const refs = [...document.querySelectorAll('.card .sp-variable-value')];
                const clone = document.querySelector('#shortcut-preview').cloneNode(true);
                for (const icon of clone.querySelectorAll('.sp-action-icon')) icon.remove();
                const panel = document.querySelector('.sp-variables-container');
                return {sourcePreserved: JSON.stringify(data) === original && JSON.stringify(window.referencePreview.data) === original,
                    catalogPreserved: JSON.stringify(window.referenceCatalog) === window.referenceCatalogBefore,
                    cards: cards.length, count: document.querySelector('.sp-header-action-count')?.textContent,
                    indices: cards.map(card => card.getAttribute('data-action-index')), IDs: cards.map(card => card.id),
                    lastTitle: cards.at(-1)?.querySelector('.sp-action-title')?.textContent,
                    references: refs.map(node => node.lastElementChild.textContent), hrefs: refs.map(node => node.getAttribute('href')),
                    referenceGlyphs: refs.map(node => node.querySelector('.sp-variable-icon')?.textContent),
                    panelNames: [...document.querySelectorAll('.sp-variables-container .sp-variable-value')].map(node => node.lastElementChild.textContent),
                    panelDisplay: panel ? getComputedStyle(panel).display : null,
                    raw: [...document.querySelectorAll('.card .sp-raw-value')].map(node => node.textContent),
                    fullText: clone.textContent, authoredHTMLInterpreted: document.querySelectorAll('#shortcut-preview b, #shortcut-preview script').length,
                    diagnostics: window.referencePreview.diagnostics};
            }, {data, variables: fixture.variables ?? false});
            const actual = test.actual;
            assert.equal(actual.sourcePreserved, true); assert.equal(actual.catalogPreserved, true);
            assert.equal(actual.cards, fixture.actions.length); assert.equal(actual.count, `${fixture.actions.length} actions`);
            assert.deepEqual(actual.indices, fixture.actions.map((_, i) => String(i)));
            assert.deepEqual(actual.IDs, fixture.actions.map(action => action.WFWorkflowActionParameters.UUID ? 'action-' + action.WFWorkflowActionParameters.UUID : ''));
            assert.equal(actual.lastTitle, 'Nothing'); assert.deepEqual(actual.diagnostics, []);
            assert.deepEqual(actual.references, fixture.references);
            assert.deepEqual(actual.hrefs, fixture.hrefs ?? fixture.references.map(() => null));
            assert.deepEqual(actual.panelNames, fixture.panelNames ?? []);
            assert.deepEqual(actual.raw, (fixture.raw ?? []).map(value => JSON.stringify(value, null, 2)));
            assert.equal(actual.authoredHTMLInterpreted, 0);
            for (const text of fixture.fullText ?? []) assert.ok(actual.fullText.includes(text), `Exact UTF-16 token text must remain: ${JSON.stringify(text)}`);
            test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = error.stack;}
        if (fixture.screenshot) {
            const name = fixture.id.split('/')[1] + '.png'; await page.screenshot({path: resolve(output, name), fullPage: true});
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
    result.finishedAt = new Date().toISOString(); await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, browser: result.browserVersion, sourceBytesPreserved: result.sourceBytesPreserved, cases: result.cases.map(test => ({id: test.id, status: test.status, error: test.error}))}, null, 2));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
