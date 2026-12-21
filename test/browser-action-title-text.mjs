import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Catalog titles and unknown action identifiers are authored presentation text.
// The original rich header components and general HTML helpers are exercised
// through real actions; no renderer, metadata registry or codec is replaced.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = process.env.PREVIEW_EVIDENCE ? resolve(process.env.PREVIEW_EVIDENCE) : await mkdtemp(resolve(tmpdir(), 'action-title-text-evidence-'));
if (process.env.PREVIEW_EVIDENCE) await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort().map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-action-title-text-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: inputs(), testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], cleanupErrors: [], status: 'INCOMPLETE'};
const identifier = 'example.synthetic.header-title';
const value = '<b>value remains text</b> שלום e\u0301 😀';
const sourceUUID = '00000000-0000-4000-8000-000000000001';
const reference = {WFSerializationType: 'WFTextTokenAttachment', Value: {Type: 'ActionOutput', OutputName: 'Source', OutputUUID: sourceUUID}};
const fixtures = {
    declared: {identifier, title: '<b>Declared שלום e\u0301 😀</b>', metadata: true, expected: '<b>Declared שלום e\u0301 😀</b>'},
    unknown: {identifier: 'example.<b>Unknown שלום e\u0301 😀</b>', metadata: false, expected: 'example.<b>Unknown שלום e\u0301 😀</b>'},
    plain: {identifier, title: 'Ordinary שלום e\u0301 😀 100%', metadata: true, expected: 'Ordinary שלום e\u0301 😀 100%'},
    empty: {identifier, title: '', metadata: true, expected: ''},
    entity: {identifier, title: '&amp; &lt;b&gt; &#x1F600; שלום e\u0301 😀', metadata: true, expected: '&amp; &lt;b&gt; &#x1F600; שלום e\u0301 😀'},
    tagOnly: {identifier: '<br>', metadata: false, expected: '<br>'},
    rich: {identifier: 'is.workflow.actions.showresult', metadata: false, expected: 'Show', rich: true},
};
const workflow = fixture => ({WFWorkflowName: 'Literal action titles', WFWorkflowActions: [
    {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: sourceUUID, CustomOutputName: 'Source', WFTextActionText: 'source שלום e\u0301 😀'}},
    {WFWorkflowActionIdentifier: fixture.identifier, WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000002', ...(fixture.rich ? {Text: reference} : {Value: value})}},
    {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000003'}},
]});
const metadataFor = fixture => fixture.metadata ? {[fixture.identifier]: {title: fixture.title, params: {Value: 'Payload'}}} : null;

const load = async (page, fixture) => JSON.parse(await page.evaluate(async ({dataJSON, metadataJSON}) => {
    const data = JSON.parse(dataJSON), metadata = JSON.parse(metadataJSON);
    const host = document.querySelector('#preview'), oldRoot = host.querySelector('.sp-container');
    const oldTitles = [...host.querySelectorAll('[data-action-index="1"] .sp-action-title')];
    const oldKnown = [...host.querySelectorAll('[data-action-index="0"], [data-action-index="2"]')].map(n => n.outerHTML);
    window.api.clearActionMetadata(); if (metadata) window.api.registerActionMetadata(metadata);
    if (window.preview) window.preview.load(data);
    else window.preview = new window.api.ShortcutPreview({selector: '#preview', data, header: true, meta: false, variables: false});
    await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(resolve));
    const cards = [...host.querySelectorAll('[data-action-index]')], card = host.querySelector('[data-action-index="1"]');
    const title = card.querySelector('.sp-action-title'), bounds = title?.getBoundingClientRect();
    const header = card.querySelector('.action-header') ?? card.querySelector('.item-content');
    const icon = header?.querySelector('.sp-action-icon');
    const known = [...host.querySelectorAll('[data-action-index="0"], [data-action-index="2"]')].map(n => n.outerHTML);
    return JSON.stringify({data, metadata, sourcePreserved: JSON.stringify(data) === dataJSON && JSON.stringify(window.preview.data) === dataJSON,
        metadataPreserved: JSON.stringify(metadata) === metadataJSON, catalogPreserved: JSON.stringify(window.catalog) === window.originalCatalogJSON,
        cards: cards.length, indices: cards.map(n => n.dataset.actionIndex), ids: cards.map(n => n.id), count: host.querySelector('.sp-header-action-count')?.textContent,
        titles: cards.map(n => n.querySelector('.sp-action-title')?.textContent ?? ''),
        title: title?.textContent ?? '', titlePresent: !!title, titleHTML: title?.innerHTML ?? null, titleChildren: title ? [...title.children].map(n => n.tagName) : [],
        titleBounds: bounds ? {x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height} : null,
        values: [...card.querySelectorAll('.item-after')].map(n => ({text:n.textContent, html:n.innerHTML, parserElements:n.querySelectorAll('b, br').length})),
        references: [...card.querySelectorAll('a.sp-variable-value')].map(n => ({text:n.querySelector('.sp-variable-name')?.textContent ?? null, content:n.textContent, href:n.getAttribute('href'), html:n.outerHTML})),
        headerHTML: header?.outerHTML ?? null, iconHTML: icon?.outerHTML ?? null,
        diagnostics: window.preview.diagnostics, knownCardHTML: known, cardHTML: card.outerHTML, hostHTML: host.innerHTML,
        lifecycle: {hadOldRoot: !!oldRoot, hostPreserved: host === document.querySelector('#preview'),
            oldRootDetached: oldRoot ? !oldRoot.isConnected : null, rootReplaced: oldRoot ? oldRoot !== host.querySelector('.sp-container') : null,
            oldTitlesDetached: oldTitles.every(node => !node.isConnected), knownCardsPreserved: oldRoot ? JSON.stringify(oldKnown) === JSON.stringify(known) : null}});
}, {dataJSON: JSON.stringify(workflow(fixture)), metadataJSON: JSON.stringify(metadataFor(fixture))}));

const assertData = (actual, fixture) => {
    const data = workflow(fixture);
    assert.deepEqual(actual.data, data); assert.deepEqual(actual.metadata, metadataFor(fixture));
    assert.equal(actual.sourcePreserved, true); assert.equal(actual.metadataPreserved, true); assert.equal(actual.catalogPreserved, true);
    assert.equal(actual.cards, 3); assert.equal(actual.count, '3 actions'); assert.deepEqual(actual.indices, ['0', '1', '2']);
    assert.deepEqual(actual.ids, data.WFWorkflowActions.map(a => 'action-' + a.WFWorkflowActionParameters.UUID));
    assert.equal(actual.titles[0], 'Text'); assert.equal(actual.titles[2], 'Nothing'); assert.deepEqual(actual.diagnostics, []);
    if (fixture.rich) {
        assert.deepEqual(actual.values, []); assert.equal(actual.references.length, 1);
        assert.equal(actual.references[0].href, '#action-' + sourceUUID);
        assert.ok(actual.references[0].content.includes('Source')); assert.ok(actual.references[0].html.includes('sp-variable-icon'));
    } else {
        assert.equal(actual.values.length, 1); assert.equal(actual.values[0].text, value); assert.equal(actual.values[0].parserElements, 0);
        assert.deepEqual(actual.references, []);
    }
    assert.ok(actual.iconHTML); assert.equal(actual.lifecycle.hostPreserved, true); assert.equal(actual.lifecycle.oldTitlesDetached, true);
    if (actual.lifecycle.hadOldRoot) {
        assert.equal(actual.lifecycle.oldRootDetached, true); assert.equal(actual.lifecycle.rootReplaced, true); assert.equal(actual.lifecycle.knownCardsPreserved, true);
    }
};
const assertTitle = (actual, fixture) => {
    assert.equal(actual.title, fixture.expected, 'Action title must preserve its authored string literally');
    assert.deepEqual(actual.titleChildren, []); assert.equal(actual.titlePresent, fixture.expected.length > 0);
    if (fixture.expected.length) {
        const bounds = actual.titleBounds;
        assert.ok(bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite));
        assert.ok(bounds.width > 0 && bounds.height > 0);
    }
};
const observe = async (page, record, fixture, image) => {
    const observation = {fixture, expectedDocument: workflow(fixture), expectedMetadata: metadataFor(fixture), actual: await load(page, fixture)};
    record.observations.push(observation); assertData(observation.actual, fixture);
    if (image) observation.png = {file: image, sha256: sha(await page.screenshot({path: resolve(output, image), fullPage: true, caret: 'initial'}))};
    assertTitle(observation.actual, fixture);
};
const cases = [
    ['metadata-title-markup', async (page, record) => observe(page, record, fixtures.declared, 'metadata-title-markup.png')],
    ['unknown-identifier-markup', async (page, record) => observe(page, record, fixtures.unknown)],
    ['plain-title-control', async (page, record) => observe(page, record, fixtures.plain, 'plain-title-control.png')],
    ['empty-title-control', async (page, record) => observe(page, record, fixtures.empty)],
    // Entities are another HTML-parser transformation. A tag-only identifier
    // can lose all visible text, though its source action still exists.
    ['entity-and-tag-only-titles', async (page, record) => {
        const states = [];
        for (const fixture of [fixtures.entity, fixtures.tagOnly]) {
            const actual = await load(page, fixture); record.observations.push({fixture, expectedDocument: workflow(fixture), expectedMetadata: metadataFor(fixture), actual});
            assertData(actual, fixture); states.push([actual, fixture]);
        }
        for (const [actual, fixture] of states) assertTitle(actual, fixture);
    }],
    ['reload-removes-previous-title-elements', async (page, record) => {
        await observe(page, record, fixtures.plain); await observe(page, record, fixtures.declared);
    }],
    // A genuine specialized Show action exercises the same title helper with
    // its original rich reference content, glyph and source UUID link intact.
    ['rich-header-control', async (page, record) => observe(page, record, fixtures.rich, 'rich-header-control.png')],
];
result.caseIDs = cases.map(([id]) => id);
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-action-title-text-browser-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error',
    resolve: {alias: {'~': resolve(root, 'src')}}, plugins: [{name: 'literal-title-real-renderer-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__literal_action_titles') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><div id="preview" style="position:relative;width:900px;height:900px"></div></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath}); result.browserVersion = browser.version();
    for (const [id, run] of cases) {
        const record = {id, status: 'INCOMPLETE', observations: [], pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 1100}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {record.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__literal_action_titles`);
            await page.evaluate(async () => {window.api = await import('/src/main.ts'); window.catalog = (await import('/src/actions.ts')).actions; window.originalCatalogJSON = JSON.stringify(window.catalog); window.preview = undefined;});
            await run(page, record); assert.deepEqual(record.pageErrors, []); record.status = 'PASS';
        } catch (error) {record.status = 'FAIL'; record.error = error.stack;}
        finally {
            try {await page.close();} catch (error) {record.status = 'FAIL'; record.cleanupError = error.stack; result.cleanupErrors.push({stage: 'page', error: error.stack});}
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
