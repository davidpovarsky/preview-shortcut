import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Real renderer, synthetic public metadata and authored parameter names. These
// are presentation strings, not newly inferred Apple parameter identifiers.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = process.env.PREVIEW_EVIDENCE ? resolve(process.env.PREVIEW_EVIDENCE) : await mkdtemp(resolve(tmpdir(), 'parameter-label-text-evidence-'));
if (process.env.PREVIEW_EVIDENCE) await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort().map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-parameter-label-text-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: inputs(), testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], cleanupErrors: [], status: 'INCOMPLETE'};
const identifier = 'example.synthetic.literal-labels';
const value = '<b>value remains text</b> שלום e\u0301 😀';
const fixtures = {
    raw: {key: '<b>Keep שלום e\u0301 😀</b>', label: null, metadata: false, expected: '<b>Keep שלום e\u0301 😀</b>'},
    declared: {key: 'Value', label: '<b>Declared שלום e\u0301 😀</b>', metadata: true, expected: '<b>Declared שלום e\u0301 😀</b>'},
    plain: {key: 'Value', label: 'Ordinary שלום e\u0301 😀 100%', metadata: true, expected: 'Ordinary שלום e\u0301 😀 100%'},
    empty: {key: 'Value', label: '', metadata: true, expected: ''},
    entity: {key: 'Value', label: '&amp; &lt;b&gt; &#x1F600; שלום e\u0301 😀', metadata: true, expected: '&amp; &lt;b&gt; &#x1F600; שלום e\u0301 😀'},
    tagOnly: {key: '<br>', label: null, metadata: false, expected: '<br>'},
};
const workflow = fixture => ({WFWorkflowName: 'Literal parameter labels', WFWorkflowActions: [
    {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000001', WFTextActionText: 'source שלום e\u0301 😀'}},
    {WFWorkflowActionIdentifier: identifier, WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000002', [fixture.key]: value}},
    {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000003'}},
]});
const metadataFor = fixture => fixture.metadata ? {[identifier]: {title: 'Synthetic catalog card', params: {[fixture.key]: fixture.label}}} : null;

const load = async (page, fixture) => JSON.parse(await page.evaluate(async ({dataJSON, metadataJSON}) => {
    const data = JSON.parse(dataJSON), metadata = JSON.parse(metadataJSON);
    const host = document.querySelector('#preview'), oldRoot = host.querySelector('.sp-container');
    const oldLabels = [...host.querySelectorAll('[data-action-index="1"] .item-title')];
    const oldKnown = [...host.querySelectorAll('[data-action-index="0"], [data-action-index="2"]')].map(n => n.outerHTML);
    window.api.clearActionMetadata(); if (metadata) window.api.registerActionMetadata(metadata);
    if (window.preview) window.preview.load(data);
    else window.preview = new window.api.ShortcutPreview({selector: '#preview', data, header: true, meta: false, variables: false});
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(resolve));
    const cards = [...host.querySelectorAll('[data-action-index]')], card = host.querySelector('[data-action-index="1"]');
    const rows = [...card.querySelectorAll('.item-content')].map(node => {
        const inner = node.querySelector(':scope > .item-inner'), after = inner?.querySelector(':scope > .item-after');
        if (!after) return null;
        const label = inner.querySelector(':scope > .item-title');
        const bounds = label?.getBoundingClientRect();
        return {label: label?.textContent ?? '', labelPresent: !!label, labelHTML: label?.innerHTML ?? null,
            labelChildren: label ? [...label.children].map(n => n.tagName) : [],
            bounds: bounds ? {x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height} : null,
            value: after.textContent, valueHTML: after.innerHTML, valueElements: [...after.querySelectorAll('b, br')].length};
    }).filter(Boolean);
    const known = [...host.querySelectorAll('[data-action-index="0"], [data-action-index="2"]')].map(n => n.outerHTML);
    return JSON.stringify({data, metadata, sourcePreserved: JSON.stringify(data) === dataJSON && JSON.stringify(window.preview.data) === dataJSON,
        metadataPreserved: JSON.stringify(metadata) === metadataJSON, catalogPreserved: JSON.stringify(window.catalog) === window.originalCatalogJSON,
        cards: cards.length, indices: cards.map(n => n.dataset.actionIndex), ids: cards.map(n => n.id), count: host.querySelector('.sp-header-action-count')?.textContent,
        titles: cards.map(n => n.querySelector('.sp-action-title')?.textContent), rows, diagnostics: window.preview.diagnostics,
        knownCardHTML: known, cardHTML: card.outerHTML, hostHTML: host.innerHTML,
        lifecycle: {hadOldRoot: !!oldRoot, hostPreserved: host === document.querySelector('#preview'),
            oldRootDetached: oldRoot ? !oldRoot.isConnected : null, rootReplaced: oldRoot ? oldRoot !== host.querySelector('.sp-container') : null,
            oldLabelsDetached: oldLabels.every(node => !node.isConnected), knownCardsPreserved: oldRoot ? JSON.stringify(oldKnown) === JSON.stringify(known) : null}});
}, {dataJSON: JSON.stringify(workflow(fixture)), metadataJSON: JSON.stringify(metadataFor(fixture))}));

const assertData = (actual, fixture) => {
    const data = workflow(fixture);
    assert.deepEqual(actual.data, data); assert.deepEqual(actual.metadata, metadataFor(fixture));
    assert.equal(actual.sourcePreserved, true); assert.equal(actual.metadataPreserved, true); assert.equal(actual.catalogPreserved, true);
    assert.equal(actual.cards, 3); assert.equal(actual.count, '3 actions'); assert.deepEqual(actual.indices, ['0', '1', '2']);
    assert.deepEqual(actual.ids, data.WFWorkflowActions.map(a => 'action-' + a.WFWorkflowActionParameters.UUID));
    assert.deepEqual(actual.titles, ['Text', fixture.metadata ? 'Synthetic catalog card' : identifier, 'Nothing']);
    assert.deepEqual(actual.diagnostics, []); assert.equal(actual.rows.length, 1);
    assert.equal(actual.rows[0].value, value); assert.equal(actual.rows[0].valueElements, 0);
    assert.equal(actual.lifecycle.hostPreserved, true); assert.equal(actual.lifecycle.oldLabelsDetached, true);
    if (actual.lifecycle.hadOldRoot) {
        assert.equal(actual.lifecycle.oldRootDetached, true); assert.equal(actual.lifecycle.rootReplaced, true);
        assert.equal(actual.lifecycle.knownCardsPreserved, true);
    }
};
const assertLabel = (actual, fixture) => {
    assert.equal(actual.rows[0].label, fixture.expected, 'Parameter label must preserve the authored string literally');
    assert.deepEqual(actual.rows[0].labelChildren, []);
    assert.equal(actual.rows[0].labelPresent, fixture.expected.length > 0);
    if (fixture.expected.length) {
        const bounds = actual.rows[0].bounds;
        assert.ok(bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite));
        assert.ok(bounds.width > 0 && bounds.height > 0);
    }
};
const observe = async (page, record, fixture, image) => {
    const observation = {fixture, expectedDocument: workflow(fixture), expectedMetadata: metadataFor(fixture), actual: await load(page, fixture)};
    record.observations.push(observation); assertData(observation.actual, fixture);
    if (image) {
        await page.evaluate(() => document.fonts.ready);
        observation.png = {file: image, sha256: sha(await page.screenshot({path: resolve(output, image), fullPage: true, caret: 'initial'}))};
    }
    assertLabel(observation.actual, fixture);
};
const cases = [
    ['raw-key-markup', async (page, record) => observe(page, record, fixtures.raw, 'raw-key-markup.png')],
    ['declared-label-markup', async (page, record) => observe(page, record, fixtures.declared)],
    ['plain-label-control', async (page, record) => observe(page, record, fixtures.plain, 'plain-label-control.png')],
    ['empty-label-control', async (page, record) => observe(page, record, fixtures.empty)],
    // Entity spelling is a second HTML-parser transformation, and a tag-only
    // name can lose all visible text. Both must remain literal strings.
    ['entity-and-tag-only-labels', async (page, record) => {
        const states = [];
        for (const fixture of [fixtures.entity, fixtures.tagOnly]) {
            const actual = await load(page, fixture); record.observations.push({fixture, expectedDocument: workflow(fixture), expectedMetadata: metadataFor(fixture), actual});
            assertData(actual, fixture); states.push([actual, fixture]);
        }
        for (const [actual, fixture] of states) assertLabel(actual, fixture);
    }],
    // Reusing an element could retain the former label. Public load replaces
    // its inner root; this control verifies that original lifecycle directly.
    ['reload-removes-previous-label-elements', async (page, record) => {
        await observe(page, record, fixtures.plain);
        await observe(page, record, fixtures.raw);
    }],
];
result.caseIDs = cases.map(([id]) => id);
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-label-text-browser-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error',
    resolve: {alias: {'~': resolve(root, 'src')}}, plugins: [{name: 'literal-label-real-renderer-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__literal_parameter_labels') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><div id="preview" style="position:relative;width:900px;height:900px"></div></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    for (const [id, run] of cases) {
        const record = {id, status: 'INCOMPLETE', observations: [], pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 1100}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {record.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__literal_parameter_labels`);
            await page.evaluate(async () => {window.api = await import('/src/main.ts'); window.catalog = (await import('/src/actions.ts')).actions; window.originalCatalogJSON = JSON.stringify(window.catalog); window.preview = undefined;});
            await run(page, record); assert.deepEqual(record.pageErrors, []); record.status = 'PASS';
        } catch (error) {record.status = 'FAIL'; record.error = error.stack;}
        finally {
            try {await page.close();}
            catch (error) {record.status = 'FAIL'; record.cleanupError = error.stack; result.cleanupErrors.push({stage: 'page', error: error.stack});}
            result.cases.push(record);
        }
    }
    result.status = result.cases.length === cases.length && result.cases.every(item => item.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = error.stack;}
finally {
    for (const [stage, close] of [['browser', async () => {if (browser) await browser.close();}], ['server', async () => server.close()], ['cache', async () => rm(cacheDir, {recursive: true, force: true})]]) {
        try {await close();} catch (error) {result.cleanupErrors.push({stage, error: error.stack});}
    }
    if (result.cleanupErrors.length) result.status = 'FAIL_CLEANUP';
    try {result.inputsAfter = inputs(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);}
    catch (error) {result.postflightError = error.stack; result.sourcesUnchanged = false;}
    if (!result.sourcesUnchanged) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedUTC = new Date().toISOString();
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, sourcesUnchanged: result.sourcesUnchanged, cases: result.cases.map(item => ({id: item.id, status: item.status, observations: item.observations.length, error: item.error}))}));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
