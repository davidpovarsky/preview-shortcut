import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Use the original renderer and decoder. Unmapped names below are synthetic
// fallback inputs, not claims that Apple supports those content classes.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'coercion-labels-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0').filter(Boolean).sort().map(path => [path, sha(readFileSync(resolve(root, path)))]));
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-coercion-labels-'));
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const result = {schema: 'preview-coercion-labels-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: inputs(), testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const server = await createServer({root, configFile: false, cacheDir, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'coercion-labels-original-renderer-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__coercion_labels') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><div id="preview" style="position:relative;width:900px;height:900px"></div></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const outputName = 'Declared output אב e\u0301 😀';
const producerUUID = '00000000-0000-4000-8000-000000000001';
const uuid = index => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
const coercion = className => ({Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: className});
const reference = aggrandizements => ({Type: 'ActionOutput', OutputUUID: producerUUID, OutputName: outputName, Aggrandizements: aggrandizements});
const attachment = aggrandizements => ({WFSerializationType: 'WFTextTokenAttachment', Value: reference(aggrandizements)});
const documentFor = value => ({WFWorkflowName: 'Synthetic coercion labels שלום', WFWorkflowActions: [
    {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: producerUUID, CustomOutputName: outputName, WFTextActionText: 'synthetic source'}},
    {WFWorkflowActionIdentifier: 'example.synthetic.coercion-label', WFWorkflowActionParameters: {UUID: uuid(2), Value: value}},
    {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(3)}},
]});

const observe = async (page, document) => JSON.parse(await page.evaluate(sourceJSON => {
    const data = JSON.parse(sourceJSON), before = JSON.stringify(data);
    const oldCards = [...document.querySelectorAll('#preview [data-action-index]')];
    if (window.coercionPreviewInstance) window.coercionPreviewInstance.load(data);
    else window.coercionPreviewInstance = new window.ShortcutPreview({selector: '#preview', data, header: true, meta: false, variables: false});
    const cards = [...document.querySelectorAll('#preview [data-action-index]')], card = cards[1];
    return JSON.stringify({sourceDocument: data, sourcePreserved: JSON.stringify(data) === before, previewData: window.coercionPreviewInstance.data,
        catalogPreserved: JSON.stringify(window.actionCatalog) === window.actionCatalogBefore,
        typesPreserved: JSON.stringify(window.contentTypes) === window.contentTypesBefore,
        typeKeysPreserved: JSON.stringify(Object.keys(window.contentTypes)) === window.typeKeysBefore,
        typePrototypePreserved: Object.getPrototypeOf(window.contentTypes) === window.typePrototypeBefore,
        header: document.querySelector('.sp-header-title')?.textContent,
        actionCount: document.querySelector('.sp-header-action-count')?.textContent,
        cards: cards.map(node => ({index: node.dataset.actionIndex, id: node.id, title: node.querySelector('.sp-action-title')?.textContent})),
        references: [...card.querySelectorAll('.sp-variable-value')].map(node => ({label: node.lastElementChild?.textContent,
            href: node.getAttribute('href'), iconClass: node.querySelector('.sp-variable-icon')?.className})),
        raw: [...card.querySelectorAll('.sp-raw-value')].map(node => node.textContent),
        valueText: card.querySelector('.sp-value')?.textContent,
        valueSegments: [...(card.querySelector('.sp-value')?.childNodes ?? [])].map(node => node.nodeType === Node.TEXT_NODE
            ? {text: node.nodeValue} : node.classList.contains('sp-variable-value')
                ? {reference: node.lastElementChild?.textContent} : {element: node.nodeName, text: node.textContent}),
        interpretedHTML: card.querySelectorAll('b, script, img').length,
        oldCardsDetached: oldCards.length ? oldCards.every(node => !node.isConnected) : null,
        diagnostics: window.coercionPreviewInstance.diagnostics});
}, JSON.stringify(document)));

const assertPreserved = (state, document) => {
    assert.deepEqual(state.sourceDocument, document); assert.deepEqual(state.previewData, document);
    assert.equal(state.sourcePreserved, true); assert.equal(state.catalogPreserved, true);
    assert.equal(state.typesPreserved, true); assert.equal(state.typeKeysPreserved, true); assert.equal(state.typePrototypePreserved, true);
    assert.equal(state.header, document.WFWorkflowName); assert.equal(state.actionCount, '3 actions');
    assert.deepEqual(state.cards, [
        {index: '0', id: 'action-' + uuid(1), title: 'Text'},
        {index: '1', id: 'action-' + uuid(2), title: 'example.synthetic.coercion-label'},
        {index: '2', id: 'action-' + uuid(3), title: 'Nothing'},
    ]);
    assert.deepEqual(state.diagnostics, []); assert.equal(state.interpretedHTML, 0);
    if (state.oldCardsDetached !== null) assert.equal(state.oldCardsDetached, true);
};
const assertReference = (state, label) => {
    assert.deepEqual(state.references, [{label, href: '#action-' + producerUUID, iconClass: 'sp-action-icon sp-variable-icon icon-text_alignleft'}]);
    assert.deepEqual(state.raw, []);
};
const take = async (page, record, value, expectedLabel) => {
    const document = documentFor(value), state = await observe(page, document);
    record.observations.push({document, expectedLabel, actual: state});
    assertPreserved(state, document);
    return state;
};
const single = className => async (page, record) => {
    const expectedLabel = outputName + ' (' + className + ')';
    const state = await take(page, record, attachment([coercion(className)]), expectedLabel);
    if (className === 'constructor') {
        await page.evaluate(() => document.fonts.ready);
        record.pngSHA256 = sha(await page.screenshot({path: resolve(output, 'constructor.png'), fullPage: true, caret: 'initial'}));
    }
    assertReference(state, expectedLabel);
};

// These are the original table's twenty established labels, used only as a
// compatibility oracle; production metadata and the table are never changed.
const knownClasses = [
    ['WFStringContentItem', 'Text'], ['WFAppStoreAppContentItem', 'App store app'],
    ['WFArticleContentItem', 'Article'], ['WFContactContentItem', 'Contact'],
    ['WFDateContentItem', 'Date'], ['WFEmailAddressContentItem', 'Email address'],
    ['WFDictionaryContentItem', 'Dictionary'], ['WFFolderContentItem', 'Folder'],
    ['WFGenericFileContentItem', 'File'], ['WFImageContentItem', 'Image'],
    ['WFiTunesProductContentItem', 'iTunes Product'], ['WFLocationContentItem', 'Location'],
    ['WFDCMapsLinkContentItem', 'Map link'], ['WFAVAssetContentItem', 'Media'],
    ['WFPDFContentItem', 'PDF'], ['WFPhoneNumberContentItem', 'Phone number'],
    ['WFRichTextContentItem', 'Rich Text'], ['WFSafariWebPageContentItem', 'Safari web page'],
    ['WFNumberContentItem', 'Number'], ['WFURLContentItem', 'URL'],
];
const cases = [
    ['coercion-labels/constructor', single('constructor')],
    ['coercion-labels/prototype', single('__proto__')],
    ['coercion-labels/to-string', single('toString')],
    ['coercion-labels/value-of', single('valueOf')],
    ['coercion-labels/has-own-property', single('hasOwnProperty')],
    ['coercion-labels/known-classes-control', async (page, record) => {
        const actualTable = JSON.parse(await page.evaluate(() => JSON.stringify(window.contentTypes)));
        assert.deepEqual(actualTable, Object.fromEntries(knownClasses));
        for (const [className, label] of knownClasses) {
            const expectedLabel = outputName + ' (' + label + ')';
            const state = await take(page, record, attachment([coercion(className)]), expectedLabel);
            assertReference(state, expectedLabel);
            if (className === 'WFStringContentItem') {
                await page.evaluate(() => document.fonts.ready);
                record.controlPNG = sha(await page.screenshot({path: resolve(output, 'known-control.png'), fullPage: true, caret: 'initial'}));
            }
        }
    }],
    ['coercion-labels/unknown-literal-control', async (page, record) => {
        for (const className of ['example.synthetic.סוג e\u0301 😀 <b>literal</b>', 'wfstringcontentitem', '']) {
            const expectedLabel = outputName + (className ? ' (' + className + ')' : '');
            const state = await take(page, record, attachment([coercion(className)]), expectedLabel);
            assertReference(state, expectedLabel);
        }
    }],
    ['coercion-labels/token-string-modifier-chain', async (page, record) => {
        const prefix = 'before😀 ', suffix = ' אחרי e\u0301';
        assert.equal(prefix.length, 9);
        const modifiers = [{Type: 'WFPropertyVariableAggrandizement', PropertyName: 'Name אב'},
            {Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: 'key e\u0301'}, coercion('constructor'), coercion('WFStringContentItem')];
        const value = {WFSerializationType: 'WFTextTokenString', Value: {string: prefix + '\uFFFC' + suffix,
            attachmentsByRange: {'{9, 1}': reference(modifiers)}}};
        const expectedLabel = outputName + ' (Name אב) (key e\u0301) (constructor) (Text)';
        const state = await take(page, record, value, expectedLabel);
        assertReference(state, expectedLabel);
        assert.deepEqual(state.valueSegments, [{text: prefix}, {reference: expectedLabel}, {text: suffix}]);
    }],
    ['coercion-labels/opaque-envelope-control', async (page, record) => {
        const values = [attachment([coercion({name: 'constructor'})]),
            {WFSerializationType: 'example.synthetic.OpaqueParameterState', Value: reference([coercion('constructor')])}];
        for (const value of values) {
            const state = await take(page, record, value, null);
            assert.deepEqual(state.references, []);
            assert.deepEqual(state.raw, [JSON.stringify(value, null, 2)]);
        }
    }],
];
result.caseIDs = cases.map(([id]) => id);
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    for (const [id, run] of cases) {
        const record = {id, status: 'INCOMPLETE', observations: [], pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 1100}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {record.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__coercion_labels`);
            await page.evaluate(async () => {
                window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                window.actionCatalog = (await import('/src/actions.ts')).actions;
                window.contentTypes = (await import('/src/render.ts')).contentItemTypes;
                window.actionCatalogBefore = JSON.stringify(window.actionCatalog);
                window.contentTypesBefore = JSON.stringify(window.contentTypes);
                window.typeKeysBefore = JSON.stringify(Object.keys(window.contentTypes));
                window.typePrototypeBefore = Object.getPrototypeOf(window.contentTypes);
            });
            await run(page, record); assert.deepEqual(record.pageErrors, []); record.status = 'PASS';
        } catch (error) {record.status = 'FAIL'; record.error = String(error.stack ?? error);}
        finally {await page.close(); result.cases.push(record);}
    }
    result.status = result.cases.length === cases.length && result.cases.every(row => row.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = String(error.stack ?? error);}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    try {result.inputsAfter = inputs(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);}
    catch (error) {result.postflightError = String(error); result.sourcesUnchanged = false;}
    if (!result.sourcesUnchanged) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedUTC = new Date().toISOString();
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n', {flag: 'wx'});
    console.log(JSON.stringify({status: result.status, sourcesUnchanged: result.sourcesUnchanged,
        cases: result.cases.map(row => ({id: row.id, status: row.status, error: row.error}))}));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
