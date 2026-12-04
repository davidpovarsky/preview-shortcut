import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

// Render synthetic envelope boundaries through the original Preview consumer.
// Unknown serialization types must retain their entire original value.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'opaque-envelopes-browser-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const hashes = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort().map(p => [p, sha(readFileSync(resolve(root, p)))]));
const result = {schema: 'preview-opaque-envelopes-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))), inputsBefore: hashes(), cases: [], pageErrors: [], status: 'INCOMPLETE'};
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const executablePath = process.env.CHROMIUM_EXECUTABLE;
result.browserSHA256 = executablePath ? sha(readFileSync(executablePath)) : null;
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-opaque-envelopes-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'opaque-envelopes-test-host', configureServer(server) { server.middlewares.use((request, response, next) => {
        if (request.url !== '/__envelope_host') return next();
        response.writeHead(200, {'Content-Type': 'text/html'});
        response.end('<!doctype html><html><body><main style="max-width:860px;margin:auto;padding:16px"><div id="shortcut-preview"></div></main></body></html>');
    }); }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});


const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const name = 'מקור 😀 e\u0301';
const literal = 'שלום e\u0301 😀 <b>literal</b>';
const reference = {Type: 'ActionOutput', OutputName: name, OutputUUID: uuid(1)};
const wrapReference = Value => ({WFSerializationType: 'WFTextTokenAttachment', Value});
const wrapText = string => ({WFSerializationType: 'WFTextTokenString', Value: {string}});
const wrongTags = ['example.synthetic.OpaqueState', '', null, false, 17, {future: 'type'}];
const knownReference = wrapReference(reference);
const unknownReference = {WFSerializationType: 'example.synthetic.OpaqueReference', Value: reference};
const mixed = {WFSerializationType: 'WFTextTokenString', Value: {
    string: 'אב😀 \uFFFC סוף <b>literal</b>', attachmentsByRange: {'{5, 1}': reference},
}};
const unknownMixed = {...mixed, WFSerializationType: 'example.synthetic.OpaqueTokenState'};
const valuesToParams = values => Object.fromEntries(values.map((value, index) => ['Case' + index, value]));
const workflow = values => ({WFWorkflowName: 'Synthetic envelope qualification', WFWorkflowActions: [
    {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid(1), CustomOutputName: name, WFTextActionText: 'synthetic source'}},
    // Deliberately synthetic unknown action, not an asserted Apple identifier.
    {WFWorkflowActionIdentifier: 'example.synthetic.opaque-envelopes', WFWorkflowActionParameters: {UUID: uuid(2), ...valuesToParams(values)}},
    {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(3)}},
]});
const opaqueCase = (id, values) => ({id: 'opaque-envelopes/' + id, values, raw: values, references: []});
const fixtures = [
    opaqueCase('unknown-reference-wrapper', wrongTags.map(WFSerializationType => ({WFSerializationType, Value: reference}))),
    opaqueCase('mismatched-known-reference-wrapper', [{WFSerializationType: 'WFTextTokenString', Value: reference}]),
    opaqueCase('unknown-literal-text-wrapper', wrongTags.map((WFSerializationType, index) => ({WFSerializationType, Value: {string: index === 1 ? '' : literal}}))),
    opaqueCase('mismatched-known-text-wrapper', [{WFSerializationType: 'WFTextTokenAttachment', Value: {string: literal}}]),
    opaqueCase('unknown-nested-variable-wrapper', [...wrongTags, 'WFTextTokenString'].map(WFSerializationType => ({Variable: {WFSerializationType, Value: reference}}))),
    {...opaqueCase('reload-replaces-known-interpretation-with-whole-envelope', [unknownReference]), initialValues: [knownReference]},
    {id: 'opaque-envelopes/known-envelope-and-untyped-compatibility-control', values: [
        knownReference, {Value: reference}, {Variable: knownReference}, {Variable: {Value: reference}},
        wrapText(literal), {Value: {string: literal}}, wrapText(''),
    ], raw: [], references: [name, name, name, name], visibleText: [literal], controlScreenshot: true},
    {id: 'opaque-envelopes/mixed-token-and-opaque-payload-control', values: [
        mixed, unknownMixed, {...knownReference, FuturePayload: {data: '<b>opaque</b>', zero: 0, flag: false}},
    ], raw: [unknownMixed, {...knownReference, FuturePayload: {data: '<b>opaque</b>', zero: 0, flag: false}}],
        references: [name], visibleText: ['אב😀 ' + name + ' סוף <b>literal</b>']},
];
async function mount(page, data) {
    await page.evaluate(async data => {
        const {ShortcutPreview} = await import('/src/main.ts');
        window.envelopeCatalog = (await import('/src/actions.ts')).actions;
        window.envelopeCatalogBefore = JSON.stringify(window.envelopeCatalog);
        window.envelopeAuthored = data; window.envelopeAuthoredBefore = JSON.stringify(data);
        window.envelopePreview = new ShortcutPreview({selector: '#shortcut-preview', data, header: true, meta: false, variables: false});
        await document.fonts.ready;
    }, data);
}
async function snapshot(page) {
    return page.evaluate(() => {
        const host = document.getElementById('shortcut-preview');
        const cards = [...host.querySelectorAll('[data-action-index]')];
        const card = cards.find(node => node.getAttribute('data-action-index') === '1');
        const plain = card?.cloneNode(true);
        for (const icon of plain?.querySelectorAll('.sp-action-icon') ?? []) icon.remove();
        return {data: window.envelopePreview.data,
            authoredPreserved: JSON.stringify(window.envelopeAuthored) === window.envelopeAuthoredBefore,
            previewPreserved: JSON.stringify(window.envelopePreview.data) === window.envelopeAuthoredBefore,
            catalogPreserved: JSON.stringify(window.envelopeCatalog) === window.envelopeCatalogBefore,
            diagnostics: window.envelopePreview.diagnostics,
            count: host.querySelector('.sp-header-action-count')?.textContent,
            IDs: cards.map(node => node.id), indices: cards.map(node => node.getAttribute('data-action-index')),
            titles: cards.map(node => node.querySelector('.sp-action-title')?.textContent),
            raw: [...card.querySelectorAll('.sp-raw-value')].map(node => node.textContent),
            references: [...card.querySelectorAll('.sp-variable-value')].map(node => node.lastElementChild.textContent),
            hrefs: [...card.querySelectorAll('.sp-variable-value')].map(node => node.getAttribute('href')),
            placeholders: [...card.querySelectorAll('.sp-placeholder-value')].map(node => node.textContent),
            fullText: plain?.textContent, interpretedHTMLElements: card.querySelectorAll('b, script, img').length};
    });
}
function assertSource(actual, data) {
    assert.deepEqual(actual.data, data);
    assert.equal(actual.authoredPreserved, true); assert.equal(actual.previewPreserved, true);
    assert.equal(actual.catalogPreserved, true); assert.deepEqual(actual.diagnostics, []);
    assert.equal(actual.count, '3 actions'); assert.deepEqual(actual.indices, ['0', '1', '2']);
    assert.deepEqual(actual.IDs, [1, 2, 3].map(n => 'action-' + uuid(n)));
    assert.deepEqual(actual.titles, ['Text', 'example.synthetic.opaque-envelopes', 'Nothing']);
    assert.equal(actual.interpretedHTMLElements, 0); assert.deepEqual(actual.placeholders, []);
}
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath});
    result.browserVersion = browser.version();
    for (const [index, fixture] of fixtures.entries()) {
        const test = {id: fixture.id, status: 'INCOMPLETE', fixture: workflow(fixture.values), pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1100, height: 1000}});
        page.on('pageerror', error => {test.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__envelope_host`);
            const initialData = fixture.initialValues ? workflow(fixture.initialValues) : test.fixture;
            await mount(page, initialData);
            if (fixture.initialValues) {
                test.initialFixture = initialData; test.beforeReload = await snapshot(page); assertSource(test.beforeReload, initialData);
                assert.deepEqual(test.beforeReload.raw, []); assert.deepEqual(test.beforeReload.references, [name]);
                test.previousReferenceDetached = await page.evaluate(data => {
                    const oldReference = document.querySelector('#shortcut-preview .sp-variable-value');
                    window.envelopeAuthored = data; window.envelopeAuthoredBefore = JSON.stringify(data);
                    window.envelopePreview.load(data);
                    return !!oldReference && !oldReference.isConnected;
                }, test.fixture);
                assert.equal(test.previousReferenceDetached, true);
            }
            test.actual = await snapshot(page); assertSource(test.actual, test.fixture);
            if (index === 0 || fixture.controlScreenshot) {
                const path = resolve(output, index === 0 ? 'opaque-reference.png' : 'known-envelope-control.png');
                const png = await page.screenshot({path, fullPage: true, caret: 'initial'});
                if (index === 0) test.opaquePNG = sha(png); else test.controlPNG = sha(png);
                test.afterScreenshot = await snapshot(page);
                assert.deepEqual(test.afterScreenshot, test.actual, 'Screenshot must not mutate the observed DOM/data');
            }
            assert.deepEqual(test.actual.raw, fixture.raw.map(value => JSON.stringify(value, null, 2)), 'Every opaque envelope must remain entirely visible');
            assert.deepEqual(test.actual.references, fixture.references);
            assert.deepEqual(test.actual.hrefs, fixture.references.map(() => '#action-' + uuid(1)));
            for (const text of fixture.visibleText ?? []) assert.ok(test.actual.fullText.includes(text));
            assert.deepEqual(test.pageErrors, []); test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = String(error.stack ?? error);}
        finally {await page.close(); result.cases.push(test);}
    }
    result.status = result.cases.length === fixtures.length && result.cases.every(test => test.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = String(error.stack ?? error);}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    try {
        result.inputsAfter = hashes(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
        if (!result.sourcesUnchanged) result.status = 'FAIL_SOURCE_MUTATED';
    } catch (error) {result.postflightError = String(error); result.status = 'FAIL_SOURCE_MUTATED';}
    result.finishedUTC = new Date().toISOString(); await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, cases: result.cases.map(({id, status, error}) => ({id, status, error})), sourcesUnchanged: result.sourcesUnchanged}));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
