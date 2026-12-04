import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Actual original renderer. Parameter names here are explicitly synthetic;
// no Apple action identifiers or catalog metadata are inferred from them.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'parameter-labels-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-parameter-labels-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'),
    sourceStatus: git('status', '--porcelain'), inputsBefore: hashes(),
    testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null,
    cases: [], pageErrors: [], status: 'INCOMPLETE'};
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-parameter-labels-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error',
    resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'parameter-labels-original-renderer-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__parameter_labels') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><div id="preview" style="position:relative;width:900px;height:1000px"></div></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0,
        fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const identifier = 'example.synthetic.parameter-labels';
const names = ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__', 'Declared', 'Ordinary'];
const values = ['constructor value', 'toString value', 'valueOf value', 'hasOwnProperty value', 'proto value', 'declared שלום e\u0301 😀 <b>literal</b>', 'ordinary value'];
const explicitLabels = Object.fromEntries(names.map((name, index) => [name,
    ['Constructor label שלום', 'Text label שלום e\u0301 😀', 'Value label', 'Owner label', 'Prototype label', 'Declared label e\u0301 😀', 'Ordinary label'][index]]));
const workflow = (title, offset = 0) => ({WFWorkflowName: title,
    WFWorkflowActions: [
        {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {
            UUID: `00000000-0000-4000-8000-${String(offset + 1).padStart(12, '0')}`, WFTextActionText: 'synthetic source'}},
        {WFWorkflowActionIdentifier: identifier, WFWorkflowActionParameters: {
            UUID: `00000000-0000-4000-8000-${String(offset + 2).padStart(12, '0')}`,
            ...Object.fromEntries(names.map((name, index) => [name, values[index]]))}},
        {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {
            UUID: `00000000-0000-4000-8000-${String(offset + 3).padStart(12, '0')}`}},
    ]});

const setMetadata = (page, labels, title = 'Synthetic catalog card') => page.evaluate(({labelsJSON, title, identifier}) => {
    const labels = JSON.parse(labelsJSON);
    window.metadataAPI.clearActionMetadata();
    window.labelMetadata = labels === null ? null : {[identifier]: {title, params: labels}};
    window.labelMetadataBefore = JSON.stringify(window.labelMetadata);
    window.labelMetadataPrototype = labels === null ? null : Object.getPrototypeOf(window.labelMetadata[identifier].params);
    if (window.labelMetadata) window.metadataAPI.registerActionMetadata(window.labelMetadata);
}, {labelsJSON: JSON.stringify(labels), title, identifier});

const create = async (page, data) => {
    const preserved = await page.evaluate(sourceJSON => {
        const data = JSON.parse(sourceJSON);
        const before = JSON.stringify(data);
        window.preview = new window.ShortcutPreview({selector: '#preview', data, header: true, meta: false, variables: false});
        return before === JSON.stringify(data);
    }, JSON.stringify(data));
    assert.equal(preserved, true);
};

const snapshot = async page => JSON.parse(await page.evaluate(identifier => {
    const root = document.querySelector('#preview'), cards = [...root.querySelectorAll('[data-action-index]')];
    const card = root.querySelector('[data-action-index="1"]');
    const rows = [...card.querySelectorAll('.item-content')].map(node => {
        const inner = node.querySelector(':scope > .item-inner');
        const after = inner?.querySelector(':scope > .item-after');
        return after ? {label: inner.querySelector(':scope > .item-title')?.textContent ?? '', value: after.textContent} : null;
    }).filter(Boolean);
    return JSON.stringify({data: window.preview.data, cards: cards.length,
        count: root.querySelector('.sp-header-action-count')?.textContent,
        title: root.querySelector('.sp-header-title')?.textContent,
        indices: cards.map(node => node.getAttribute('data-action-index')), IDs: cards.map(node => node.id),
        titles: cards.map(node => node.querySelector('.sp-action-title')?.textContent), rows,
        diagnostics: window.preview.diagnostics,
        metadata: window.labelMetadata,
        metadataPreserved: JSON.stringify(window.labelMetadata) === window.labelMetadataBefore,
        metadataPrototypePreserved: window.labelMetadata === null || Object.getPrototypeOf(window.labelMetadata[identifier].params) === window.labelMetadataPrototype,
        catalogPreserved: JSON.stringify(window.labelCatalog) === window.labelCatalogBefore,
        authoredHTMLInterpreted: root.querySelectorAll('.item-title b, .item-after b, .item-title script, .item-after script').length});
}, identifier));

const assertDocument = (state, data, cardTitle) => {
    assert.deepEqual(state.data, data); assert.equal(state.title, data.WFWorkflowName);
    assert.equal(state.cards, 3); assert.equal(state.count, '3 actions');
    assert.deepEqual(state.indices, ['0', '1', '2']);
    assert.deepEqual(state.IDs, data.WFWorkflowActions.map(action => 'action-' + action.WFWorkflowActionParameters.UUID));
    assert.deepEqual(state.titles, ['Text', cardTitle, 'Nothing']);
    assert.deepEqual(state.rows.map(row => row.value), values);
    assert.deepEqual(state.diagnostics, []); assert.equal(state.catalogPreserved, true);
    assert.equal(state.metadataPreserved, true); assert.equal(state.metadataPrototypePreserved, true);
    assert.equal(state.authoredHTMLInterpreted, 0);
};

const cases = [
    ['parameter-labels/absent-labels-use-original-keys', async (page, record) => {
        const data = workflow('Catalog parameter names שלום'); record.documents = [data];
        await setMetadata(page, {Declared: 'Declared label'}); await create(page, data);
        record.actual = await snapshot(page); assertDocument(record.actual, data, 'Synthetic catalog card');
        await page.evaluate(() => document.fonts.ready);
        record.pngSHA256 = sha(await page.screenshot({path: resolve(output, 'absent-labels.png'), fullPage: true, caret: 'initial'}));
        assert.deepEqual(record.actual.rows.map(row => row.label), [...names.slice(0, 5), 'Declared label', 'Ordinary']);
    }],
    ['parameter-labels/reload-removes-previous-explicit-labels', async (page, record) => {
        const old = workflow('Previous explicit labels'), data = workflow('Reloaded raw keys', 100);
        record.documents = [old, data];
        await setMetadata(page, explicitLabels); await create(page, old);
        record.before = await snapshot(page); assertDocument(record.before, old, 'Synthetic catalog card');
        assert.deepEqual(record.before.rows.map(row => row.label), Object.values(explicitLabels));
        await page.evaluate(() => {window.oldLabelNodes = [...document.querySelectorAll('[data-action-index="1"] .item-title')];});
        await setMetadata(page, {});
        record.reload = await page.evaluate(sourceJSON => {
            const data = JSON.parse(sourceJSON);
            const before = JSON.stringify(data); window.preview.load(data);
            return {sourcePreserved: JSON.stringify(data) === before, oldLabelsDetached: window.oldLabelNodes.every(node => !node.isConnected)};
        }, JSON.stringify(data));
        record.actual = await snapshot(page); assertDocument(record.actual, data, 'Synthetic catalog card');
        assert.deepEqual(record.reload, {sourcePreserved: true, oldLabelsDetached: true});
        assert.deepEqual(record.actual.rows.map(row => row.label), names);
    }],
    ['parameter-labels/explicit-special-key-labels-control', async (page, record) => {
        const data = workflow('Explicit catalog labels e\u0301 😀'); record.documents = [data];
        await setMetadata(page, explicitLabels); await create(page, data);
        record.actual = await snapshot(page); assertDocument(record.actual, data, 'Synthetic catalog card');
        assert.deepEqual(record.actual.rows.map(row => row.label), Object.values(explicitLabels));
        await page.evaluate(() => document.fonts.ready);
        record.controlPNG = sha(await page.screenshot({path: resolve(output, 'explicit-labels-control.png'), fullPage: true, caret: 'initial'}));
    }],
    ['parameter-labels/no-metadata-raw-key-control', async (page, record) => {
        const data = workflow('No metadata'); record.documents = [data];
        await setMetadata(page, null); await create(page, data);
        record.actual = await snapshot(page); assertDocument(record.actual, data, identifier);
        assert.deepEqual(record.actual.rows.map(row => row.label), names);
    }],
];

result.caseIDs = cases.map(([id]) => id);
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    for (const [id, run] of cases) {
        const record = {id, status: 'INCOMPLETE', pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 1100}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {record.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__parameter_labels`);
            await page.evaluate(async () => {
                const api = await import('/src/main.ts'); window.ShortcutPreview = api.ShortcutPreview; window.metadataAPI = api;
                window.labelCatalog = (await import('/src/actions.ts')).actions;
                if (!window.labelCatalog || !Object.keys(window.labelCatalog).length) throw new Error('Original action registry missing');
                window.labelCatalogBefore = JSON.stringify(window.labelCatalog);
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
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, sourcesUnchanged: result.sourcesUnchanged,
        cases: result.cases.map(item => ({id: item.id, status: item.status, error: item.error}))}));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
