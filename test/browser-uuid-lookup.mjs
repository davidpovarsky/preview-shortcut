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
// This suite does not replace the UUID lookup, reference codec or action catalog.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'uuid-lookup-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-uuid-lookup-'));
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const result = {schema: 'preview-uuid-lookup-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'uuid-lookup-original-renderer-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__uuid_lookup') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><div id="preview" style="position:relative;width:900px;height:1100px"></div></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const outputName = 'original producer שלום e\u0301 😀';
const uuid = index => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
const unknownProducer = 'example.synthetic.uuid-source';
const prefixIdentifier = 'example.synthetic.lookup-prefix';
const workflow = (options = {}) => {
    const offset = options.offset ?? 0;
    const producer = {UUID: uuid(offset + 1), WFTextActionText: 'Original producer'};
    if (Object.hasOwn(options, 'shadow')) producer.hasOwnProperty = options.shadow;
    const reference = {WFSerializationType: 'WFTextTokenAttachment', Value: {
        Type: 'ActionOutput', OutputUUID: uuid(offset + 1), OutputName: outputName}};
    const actions = [
        {WFWorkflowActionIdentifier: options.unknownProducer ? unknownProducer : 'is.workflow.actions.gettext', WFWorkflowActionParameters: producer},
        {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid(offset + 2), WFTextActionText: reference}},
        {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(offset + 3)}},
    ];
    if (options.prefix) actions.unshift({WFWorkflowActionIdentifier: prefixIdentifier,
        WFWorkflowActionParameters: {UUID: uuid(offset), hasOwnProperty: 'opaque preserved שלום', Payload: {Keep: true, Text: '<b>literal</b>'}}});
    if (options.missingParameters) actions.unshift({WFWorkflowActionIdentifier: 'is.workflow.actions.nothing'});
    return {WFWorkflowName: options.title ?? 'UUID lookup שלום', WFWorkflowActions: actions};
};

const create = (page, data) => page.evaluate(sourceJSON => {
    window.uuidInput = JSON.parse(sourceJSON);
    window.uuidInputBefore = JSON.stringify(window.uuidInput);
    let error = null;
    try {window.preview = new window.ShortcutPreview({selector: '#preview', data: window.uuidInput, header: true, meta: false, variables: false});}
    catch (failure) {error = {name: failure.name, message: failure.message, stack: failure.stack};}
    return {error, sourceUnchanged: JSON.stringify(window.uuidInput) === window.uuidInputBefore};
}, JSON.stringify(data));

const snapshot = async page => JSON.parse(await page.evaluate(() => {
    const host = document.querySelector('#preview'), cards = [...host.querySelectorAll('[data-action-index]')];
    return JSON.stringify({sourceDocument: window.uuidInput, sourcePreserved: JSON.stringify(window.uuidInput) === window.uuidInputBefore,
        previewData: window.preview?.data ?? null, catalogPreserved: JSON.stringify(window.uuidCatalog) === window.uuidCatalogBefore,
        header: host.querySelector('.sp-header-title')?.textContent ?? null,
        actionCount: host.querySelector('.sp-header-action-count')?.textContent ?? null,
        cards: cards.map(card => ({index: card.dataset.actionIndex, id: card.id, title: card.querySelector('.sp-action-title')?.textContent ?? null})),
        references: [...host.querySelectorAll('.sp-variable-value')].map(node => ({label: node.lastElementChild?.textContent,
            href: node.getAttribute('href'), iconClass: node.querySelector('.sp-variable-icon')?.className,
            iconBackground: node.querySelector('.sp-variable-icon')?.style.backgroundColor})),
        raw: [...host.querySelectorAll('.sp-raw-value')].map(node => node.textContent),
        diagnostics: window.preview?.diagnostics ?? null,
        interpretedAuthoredHTML: host.querySelectorAll('.sp-value b, .sp-value script').length});
}));

const assertSuccessfulDocument = (state, operation, document, options = {}) => {
    // Keep source/catalog observations meaningful even for the original thrown constructor.
    assert.deepEqual(state.sourceDocument, document);
    assert.equal(state.sourcePreserved, true); assert.equal(state.catalogPreserved, true);
    assert.equal(operation.sourceUnchanged, true);
    assert.equal(operation.error, null);
    assert.deepEqual(state.previewData, document); assert.equal(state.header, document.WFWorkflowName);
    assert.equal(state.cards.length, document.WFWorkflowActions.length);
    assert.equal(state.actionCount, `${document.WFWorkflowActions.length} actions`);
    assert.deepEqual(state.cards.map(card => card.index), document.WFWorkflowActions.map((_, index) => String(index)));
    assert.deepEqual(state.cards.map(card => card.id), document.WFWorkflowActions.map(action => action.WFWorkflowActionParameters?.UUID ? 'action-' + action.WFWorkflowActionParameters.UUID : ''));
    assert.deepEqual(state.cards.map(card => card.title), document.WFWorkflowActions.map(action => ({
        'is.workflow.actions.gettext': 'Text', 'is.workflow.actions.nothing': 'Nothing',
    }[action.WFWorkflowActionIdentifier] ?? action.WFWorkflowActionIdentifier)));
    assert.deepEqual(state.diagnostics, []); assert.equal(state.interpretedAuthoredHTML, 0);
    assert.equal(state.references.length, 1); assert.equal(state.references[0].label, outputName);
    assert.equal(state.references[0].href, '#action-' + uuid((options.offset ?? 0) + 1));
    assert.equal(state.references[0].iconClass, 'sp-action-icon sp-variable-icon ' + (options.unknownProducer ? 'wand_stars' : 'icon-text_alignleft'));
};

const shadowCase = options => async (page, record) => {
    const data = workflow(options); record.documents = [data];
    record.creation = await create(page, data); record.actual = await snapshot(page);
    assertSuccessfulDocument(record.actual, record.creation, data, options);
    if (options.prefix) {
        await page.evaluate(() => document.fonts.ready);
        record.pngSHA256 = sha(await page.screenshot({path: resolve(output, 'unrelated-prefix.png'), fullPage: true, caret: 'initial'}));
    }
};
const cases = [
    ['uuid-lookup/unshadowed-reference-control', async (page, record) => {
        const data = workflow(); record.documents = [data];
        record.creation = await create(page, data); record.actual = await snapshot(page);
        assertSuccessfulDocument(record.actual, record.creation, data);
        await page.evaluate(() => document.fonts.ready);
        record.controlPNG = sha(await page.screenshot({path: resolve(output, 'unshadowed-control.png'), fullPage: true, caret: 'initial'}));
    }],
    ['uuid-lookup/producer-string-shadow', shadowCase({shadow: 'opaque preserved'})],
    ['uuid-lookup/producer-boolean-shadow', shadowCase({shadow: false})],
    ['uuid-lookup/producer-null-shadow', shadowCase({shadow: null})],
    ['uuid-lookup/unrelated-prefix-shadow', shadowCase({prefix: true})],
    ['uuid-lookup/reload-to-shadowed-source', async (page, record) => {
        const old = workflow({title: 'Before reload'}), options = {shadow: 'opaque after reload', offset: 100, title: 'After reload שלום'};
        const data = workflow(options); record.documents = [old, data];
        record.creation = await create(page, old); record.before = await snapshot(page);
        assertSuccessfulDocument(record.before, record.creation, old);
        await page.evaluate(() => {window.oldUUIDCards = [...document.querySelectorAll('#preview [data-action-index]')];});
        record.reload = await page.evaluate(sourceJSON => {
            window.uuidInput = JSON.parse(sourceJSON); window.uuidInputBefore = JSON.stringify(window.uuidInput);
            let error = null;
            try {window.preview.load(window.uuidInput);}
            catch (failure) {error = {name: failure.name, message: failure.message, stack: failure.stack};}
            return {error, sourceUnchanged: JSON.stringify(window.uuidInput) === window.uuidInputBefore,
                oldCardsDetached: window.oldUUIDCards.every(card => !card.isConnected)};
        }, JSON.stringify(data));
        record.actual = await snapshot(page);
        assertSuccessfulDocument(record.actual, record.reload, data, options);
        assert.equal(record.reload.oldCardsDetached, true);
    }],
    ['uuid-lookup/missing-parameters-control', shadowCase({missingParameters: true})],
    ['uuid-lookup/unknown-producer-control', shadowCase({unknownProducer: true})],
];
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
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__uuid_lookup`);
            await page.evaluate(async () => {
                window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                window.uuidCatalog = (await import('/src/actions.ts')).actions;
                if (!window.uuidCatalog || !Object.keys(window.uuidCatalog).length) throw new Error('Original action catalog missing');
                window.uuidCatalogBefore = JSON.stringify(window.uuidCatalog);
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
