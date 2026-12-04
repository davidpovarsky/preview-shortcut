import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// The original renderer and public load API receive synthetic, exact JSON.
// This suite does not replace the connection renderer, reference codec or action catalog.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'reference-connections-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-reference-connections-'));
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const result = {schema: 'preview-reference-connections-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'reference-connections-original-renderer-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__reference_connections') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><div id="preview" style="position:relative;width:900px;height:1100px"></div></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const outputName = 'original producer שלום e\u0301 😀';
const producerUUID = '00000000-0000-4000-8000-000000000001';
const reference = {Type: 'ActionOutput', OutputUUID: producerUUID, OutputName: outputName};
const attachment = {WFSerializationType: 'WFTextTokenAttachment', Value: reference};
const text = 'שלום 😀 \uFFFC tail';
const range = `{${text.indexOf('\uFFFC')}, 1}`;
const consumerIdentifier = 'example.synthetic.reference-consumer';
const workflow = (value, title = 'Reference connections שלום') => ({WFWorkflowName: title, WFWorkflowActions: [
    {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: producerUUID, WFTextActionText: 'Original producer'}},
    {WFWorkflowActionIdentifier: consumerIdentifier, WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000002', Input: value}},
    {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000003'}},
]});
const create = (page, data) => page.evaluate(sourceJSON => {
    window.connectionInput = JSON.parse(sourceJSON);
    window.connectionInputBefore = JSON.stringify(window.connectionInput);
    window.preview = new window.ShortcutPreview({selector: '#preview', data: window.connectionInput, header: true, meta: false, variables: false});
    return {sourceUnchanged: JSON.stringify(window.connectionInput) === window.connectionInputBefore};
}, JSON.stringify(data));
const snapshot = async page => JSON.parse(await page.evaluate(() => {
    const host = document.querySelector('#preview'), cards = [...host.querySelectorAll('[data-action-index]')];
    return JSON.stringify({sourceDocument: window.connectionInput, sourcePreserved: JSON.stringify(window.connectionInput) === window.connectionInputBefore,
        previewData: window.preview.data, catalogPreserved: JSON.stringify(window.connectionCatalog) === window.connectionCatalogBefore,
        header: host.querySelector('.sp-header-title')?.textContent ?? null,
        actionCount: host.querySelector('.sp-header-action-count')?.textContent ?? null,
        cards: cards.map(card => ({index: card.dataset.actionIndex, id: card.id, title: card.querySelector('.sp-action-title')?.textContent ?? null,
            linked: card.classList.contains('sp-linked-action'), innerHTML: card.innerHTML, text: card.textContent,
            before: {content: getComputedStyle(card, '::before').content, width: getComputedStyle(card, '::before').width,
                height: getComputedStyle(card, '::before').height, position: getComputedStyle(card, '::before').position},
            frame: card.getBoundingClientRect().toJSON()})),
        references: [...host.querySelectorAll('.sp-variable-value')].map(node => ({label: node.lastElementChild?.textContent,
            href: node.getAttribute('href'), iconClass: node.querySelector('.sp-variable-icon')?.className})),
        raw: [...host.querySelectorAll('.sp-raw-value')].map(node => node.textContent),
        diagnostics: window.preview.diagnostics,
        interpretedAuthoredHTML: host.querySelectorAll('.sp-value b, .sp-value script').length});
}));
const assertDocument = (state, operation, document, specification) => {
    assert.deepEqual(state.sourceDocument, document); assert.deepEqual(state.previewData, document);
    assert.equal(state.sourcePreserved, true); assert.equal(state.catalogPreserved, true); assert.equal(operation.sourceUnchanged, true);
    assert.equal(state.header, document.WFWorkflowName); assert.equal(state.actionCount, '3 actions');
    assert.equal(state.cards.length, 3); assert.deepEqual(state.cards.map(card => card.index), ['0', '1', '2']);
    assert.deepEqual(state.cards.map(card => card.id), document.WFWorkflowActions.map(action => 'action-' + action.WFWorkflowActionParameters.UUID));
    assert.deepEqual(state.cards.map(card => card.title), ['Text', consumerIdentifier, 'Nothing']);
    assert.deepEqual(state.diagnostics, []); assert.equal(state.interpretedAuthoredHTML, 0);
    assert.equal(state.references.length, specification.rich ? 1 : 0);
    if (specification.rich) {
        assert.equal(state.references[0].label, outputName); assert.equal(state.references[0].href, '#action-' + producerUUID);
        assert.equal(state.references[0].iconClass, 'sp-action-icon sp-variable-icon icon-text_alignleft');
    }
    assert.deepEqual(state.raw, specification.raw ? [JSON.stringify(specification.value, null, 2)] : []);
    assert.equal(state.cards[0].linked, false); assert.equal(state.cards[2].linked, false);
};
const assertConnection = (state, expected) => {
    const card = state.cards[1];
    assert.equal(card.linked, expected, 'Only a proven output reference may connect to the previous action');
    assert.equal(card.before.content, expected ? '" "' : 'none');
    if (expected) {assert.ok(Number.parseFloat(card.before.width) > 0); assert.ok(Number.parseFloat(card.before.height) > 0); assert.equal(card.before.position, 'absolute');}
};
const specs = [
    {id: 'reference-connections/known-direct-control', value: attachment, rich: true, linked: true, screenshot: 'known-direct.png'},
    {id: 'reference-connections/variable-attachment-control', value: {WFSerializationType: 'WFVariableAttachment', Value: reference}, rich: true, linked: true},
    {id: 'reference-connections/legacy-attachment-control', value: {Value: reference}, rich: true, linked: true},
    {id: 'reference-connections/opaque-outer-after-reload', value: {...attachment, Opaque: {Keep: 'original <b>שלום</b>'}}, raw: true, linked: false, reload: true, screenshot: 'opaque-outer.png'},
    {id: 'reference-connections/opaque-inner-field', value: {WFSerializationType: 'WFTextTokenAttachment', Value: {...reference, Opaque: 'preserve me'}}, raw: true, linked: false},
    {id: 'reference-connections/dictionary-envelope-output-fields', value: {WFSerializationType: 'WFDictionaryFieldValue', Value: {...reference, WFDictionaryFieldValueItems: []}}, raw: true, linked: false},
    {id: 'reference-connections/malformed-token-range', value: {WFSerializationType: 'WFTextTokenString', Value: {string: text, attachmentsByRange: {'{999, 1}': reference}}}, raw: true, linked: false},
    // Combined opaque rendering preserves the unknown marker and complete payload.
    // The original connection-only component's rich-display oracle remains in its history.
    {id: 'reference-connections/unknown-serialization-marker', value: {WFSerializationType: 'FutureSerialization', Value: reference}, raw: true, linked: false},
    {id: 'reference-connections/known-token-utf16-control', value: {WFSerializationType: 'WFTextTokenString', Value: {string: text, attachmentsByRange: {[range]: reference}}}, rich: true, linked: true, tokenText: true},
    // Preserve the original nested chip; this scope does not add its previously
    // absent connection or claim a complete nested dependency graph.
    {id: 'reference-connections/conditional-wrapper-control', value: {Variable: attachment}, rich: true, linked: false},
    {id: 'reference-connections/variable-attachment-nested-control', value: {Variable: {WFSerializationType: 'WFVariableAttachment', Value: reference}}, rich: true, linked: false},
    {id: 'reference-connections/variable-attachment-opaque-outer', value: {WFSerializationType: 'WFVariableAttachment', Value: reference, Opaque: {keep: 0}}, raw: true, linked: false},
    {id: 'reference-connections/variable-attachment-opaque-inner', value: {WFSerializationType: 'WFVariableAttachment', Value: {...reference, Opaque: {keep: false}}}, raw: true, linked: false},
];
const cases = specs.map(specification => [specification.id, async (page, record) => {
    const document = workflow(specification.value); record.documents = [document];
    record.specification = specification;
    if (specification.reload) {
        const old = workflow(attachment, 'Before opaque reload'); record.documents.unshift(old);
        record.creation = await create(page, old); record.before = await snapshot(page);
        assertDocument(record.before, record.creation, old, {value: attachment, rich: true}); assertConnection(record.before, true);
        await page.evaluate(() => {window.oldConnectionCards = [...document.querySelectorAll('#preview [data-action-index]')];});
        record.operation = await page.evaluate(sourceJSON => {
            window.connectionInput = JSON.parse(sourceJSON); window.connectionInputBefore = JSON.stringify(window.connectionInput);
            window.preview.load(window.connectionInput);
            return {sourceUnchanged: JSON.stringify(window.connectionInput) === window.connectionInputBefore,
                oldCardsDetached: window.oldConnectionCards.every(card => !card.isConnected)};
        }, JSON.stringify(document));
    } else {record.operation = await create(page, document);}
    record.actual = await snapshot(page);
    // Preserve the actual baseline visual before the expected regression assertion.
    if (specification.screenshot) {
        await page.evaluate(() => document.fonts.ready);
        const bytes = await page.screenshot({path: resolve(output, specification.screenshot), fullPage: true, caret: 'initial'});
        record.screenshot = {name: specification.screenshot, bytes: bytes.length, sha256: sha(bytes)};
    }
    assertDocument(record.actual, record.operation, document, specification);
    if (specification.reload) assert.equal(record.operation.oldCardsDetached, true);
    if (specification.tokenText) {assert.ok(record.actual.cards[1].text.includes('שלום 😀 ')); assert.ok(record.actual.cards[1].text.includes(' tail'));}
    assertConnection(record.actual, specification.linked);
}]);
result.caseIDs = cases.map(([id]) => id);
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    for (const [id, run] of cases) {
        const record = {id, status: 'INCOMPLETE', pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 1200}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {record.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__reference_connections`);
            await page.evaluate(async () => {
                window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                window.connectionCatalog = (await import('/src/actions.ts')).actions;
                if (!window.connectionCatalog || !Object.keys(window.connectionCatalog).length) throw new Error('Original action catalog missing');
                window.connectionCatalogBefore = JSON.stringify(window.connectionCatalog);
            });
            await run(page, record); assert.deepEqual(record.pageErrors, []); record.status = 'PASS';
        } catch (error) {record.status = 'FAIL'; record.error = error.stack;}
        finally {await page.close(); result.cases.push(record);}
    }
    result.status = result.cases.length === cases.length && result.cases.every(item => item.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = error.stack;}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    try {result.inputsAfter = hashes(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);}
    catch (error) {result.postflightError = error.stack; result.sourcesUnchanged = false;}
    if (!result.sourcesUnchanged) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedUTC = new Date().toISOString();
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n', {flag: 'wx'});
    console.log(JSON.stringify({status: result.status, sourcesUnchanged: result.sourcesUnchanged,
        cases: result.cases.map(item => ({id: item.id, status: item.status, error: item.error}))}));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
