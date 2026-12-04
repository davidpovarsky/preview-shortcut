import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Unknown identifiers below are synthetic lookup inputs, not Apple actions.
// Exercise the original public renderer and its original built-in definitions.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'builtin-registry-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-builtin-registry-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'),
    sourceStatus: git('status', '--porcelain'), inputsBefore: hashes(),
    testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null,
    cases: [], pageErrors: [], status: 'INCOMPLETE'};
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-builtin-registry-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error',
    resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'builtin-registry-original-renderer-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__builtin_registry') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><div id="preview" style="position:relative;width:900px;height:1000px"></div></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0,
        fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const uuid = value => `00000000-0000-4000-8000-${String(value).padStart(12, '0')}`;
const literal = 'Literal שלום e\u0301 😀 <b>unchanged</b>';
const workflow = (identifier, title = 'Original definition lookup', offset = 0) => ({WFWorkflowName: title,
    WFWorkflowActions: [
        {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {
            UUID: uuid(offset + 1), WFTextActionText: 'Original producer'}},
        {WFWorkflowActionIdentifier: identifier, WFWorkflowActionParameters: {
            UUID: uuid(offset + 2), SyntheticValue: literal, WFTextActionText: 'Known Text control'}},
        {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(offset + 3)}},
    ]});

const metadata = async (page, entries = null) => page.evaluate(sourceJSON => {
    window.api.clearActionMetadata();
    window.authoredMetadata = JSON.parse(sourceJSON);
    window.authoredMetadataBefore = JSON.stringify(window.authoredMetadata);
    if (window.authoredMetadata) window.api.registerActionMetadata(window.authoredMetadata);
}, JSON.stringify(entries));

const load = async (page, data, reload = false) => page.evaluate(({sourceJSON, reload}) => {
    const data = JSON.parse(sourceJSON), before = JSON.stringify(data);
    window.renderError = null;
    try {
        if (reload) window.preview.load(data);
        else window.preview = new window.api.ShortcutPreview({selector: '#preview', data, header: true, meta: false, variables: false});
    } catch (error) {window.renderError = error.message;}
    window.sourcePreserved = JSON.stringify(data) === before;
}, {sourceJSON: JSON.stringify(data), reload});

const snapshot = async (page, lookupUUID = uuid(2)) => JSON.parse(await page.evaluate(lookupUUID => {
    const container = document.querySelector('#preview');
    const cards = [...container.querySelectorAll('[data-action-index]')];
    const middle = container.querySelector('[data-action-index="1"]');
    const rows = [...(middle?.querySelectorAll('.item-content') ?? [])].map(node => {
        const inner = node.querySelector(':scope > .item-inner'), after = inner?.querySelector(':scope > .item-after');
        return after ? {label: inner.querySelector(':scope > .item-title')?.textContent ?? '', value: after.textContent} : null;
    }).filter(Boolean);
    const definition = window.renderer.getActionByUUID(lookupUUID);
    return JSON.stringify({data: window.preview?.data, error: window.renderError, sourcePreserved: window.sourcePreserved,
        title: container.querySelector('.sp-header-title')?.textContent,
        cards: cards.length, count: container.querySelector('.sp-header-action-count')?.textContent,
        indices: cards.map(card => card.getAttribute('data-action-index')), IDs: cards.map(card => card.id),
        titles: cards.map(card => card.querySelector('.sp-action-title')?.textContent ?? null),
        middleText: middle?.textContent, rows, diagnostics: window.preview?.diagnostics,
        references: [...container.querySelectorAll('a.sp-variable-value')].map(node => ({text: node.lastElementChild?.textContent, href: node.getAttribute('href'), icon: node.querySelector('.sp-variable-icon')?.className})),
        lookupKind: definition === null ? 'null' : typeof definition,
        catalog: window.catalog, catalogKeys: Object.keys(window.catalog),
        catalogPreserved: JSON.stringify(window.catalog) === window.catalogBefore &&
            Object.keys(window.catalog).length === window.catalogEntries.length && window.catalogEntries.every(([key, value]) => window.catalog[key] === value),
        metadata: window.authoredMetadata,
        metadataPreserved: JSON.stringify(window.authoredMetadata) === window.authoredMetadataBefore,
        unexpectedMarkup: container.querySelectorAll('.item-after b, .item-after script').length});
}, lookupUUID));

const assertDocument = (actual, data) => {
    assert.equal(actual.error, null); assert.equal(actual.sourcePreserved, true); assert.deepEqual(actual.data, data);
    assert.equal(actual.title, data.WFWorkflowName); assert.equal(actual.cards, 3); assert.equal(actual.count, '3 actions');
    assert.deepEqual(actual.indices, ['0', '1', '2']);
    assert.deepEqual(actual.IDs, data.WFWorkflowActions.map(action => 'action-' + action.WFWorkflowActionParameters.UUID));
    assert.equal(actual.titles[2], 'Nothing'); assert.deepEqual(actual.diagnostics, []);
    assert.equal(actual.catalogPreserved, true); assert.equal(actual.metadataPreserved, true);
    assert.equal(actual.unexpectedMarkup, 0);
};
const assertUnknown = (actual, data, title, label = 'SyntheticValue') => {
    assertDocument(actual, data); assert.deepEqual(actual.titles, ['Text', title, 'Nothing']);
    assert.deepEqual(actual.rows, [{label, value: literal}, {label: 'WFTextActionText', value: 'Known Text control'}]);
    assert.equal(actual.lookupKind, 'null');
};
const observe = async (page, record, identifier, title, entries = null) => {
    const data = workflow(identifier, title); await metadata(page, entries); await load(page, data, Boolean(record.observations?.length));
    const actual = await snapshot(page); record.observations ??= []; record.observations.push({identifier, data, actual});
    return {data, actual};
};

const cases = [
    ['builtin-registry/constructor-and-prototype-use-original-identifiers', async (page, record) => {
        for (const identifier of ['constructor', '__proto__']) await observe(page, record, identifier, 'Synthetic inherited identifier');
        for (const {identifier, data, actual} of record.observations) assertUnknown(actual, data, identifier);
    }],
    ['builtin-registry/inherited-function-names-remain-unknown', async (page, record) => {
        for (const identifier of ['toString', 'valueOf', 'hasOwnProperty', 'toLocaleString', 'propertyIsEnumerable', 'isPrototypeOf']) {
            await observe(page, record, identifier, 'Synthetic function-name identifier');
        }
        for (const {identifier, data, actual} of record.observations) assertUnknown(actual, data, identifier);
    }],
    ['builtin-registry/prefix-normalization-retains-unknown-card', async (page, record) => {
        const {data, actual} = await observe(page, record, 'is.workflow.actions.constructor', 'Synthetic prefixed identifier');
        assertUnknown(actual, data, 'constructor');
    }],
    ['builtin-registry/explicit-metadata-retains-title-and-label', async (page, record) => {
        const entries = JSON.parse('{"constructor":{"title":"Explicit catalog title שלום","params":{"SyntheticValue":"Declared value"}}}');
        const {data, actual} = await observe(page, record, 'constructor', 'Explicit metadata for unknown identifier', entries);
        await page.evaluate(() => document.fonts.ready);
        record.pngSHA256 = sha(await page.screenshot({path: resolve(output, 'explicit-metadata.png'), fullPage: true, caret: 'initial'}));
        assertUnknown(actual, data, 'Explicit catalog title שלום', 'Declared value');
    }],
    ['builtin-registry/unknown-producer-reference-retains-fallback', async (page, record) => {
        const data = workflow('is.workflow.actions.showresult', 'Unknown producer with original reference');
        data.WFWorkflowActions[0] = {WFWorkflowActionIdentifier: 'constructor', WFWorkflowActionParameters: {UUID: uuid(1), OriginalValue: literal}};
        data.WFWorkflowActions[1].WFWorkflowActionParameters = {UUID: uuid(2), Text: {WFSerializationType: 'WFTextTokenAttachment', Value: {
            Type: 'ActionOutput', OutputUUID: uuid(1), OutputName: 'Producer value שלום'}}};
        await metadata(page); await load(page, data); const actual = await snapshot(page, uuid(1));
        record.observations = [{data, actual}]; assertDocument(actual, data);
        assert.equal(actual.titles[0], 'constructor'); assert.equal(actual.lookupKind, 'null');
        assert.equal(actual.references.length, 1); assert.equal(actual.references[0].text, 'Producer value שלום');
        assert.equal(actual.references[0].href, '#action-' + uuid(1)); assert.match(actual.references[0].icon, /\bwand_stars\b/);
    }],
    ['builtin-registry/public-reload-replaces-known-with-unknown', async (page, record) => {
        const previous = workflow('is.workflow.actions.gettext', 'Previous known Text'), data = workflow('__proto__', 'Reloaded original identifier', 100);
        await metadata(page); await load(page, previous); record.before = {data: previous, actual: await snapshot(page)};
        assertDocument(record.before.actual, previous); assert.deepEqual(record.before.actual.titles, ['Text', 'Text', 'Nothing']);
        await page.evaluate(() => {window.oldCards = [...document.querySelectorAll('[data-action-index]')];});
        await load(page, data, true); const actual = await snapshot(page, uuid(102));
        record.observations = [{data, actual}];
        record.oldCardsDetached = await page.evaluate(() => window.oldCards.every(card => !card.isConnected));
        assert.equal(record.oldCardsDetached, true); assertUnknown(actual, data, '__proto__');
    }],
    ['builtin-registry/ordinary-unknown-control', async (page, record) => {
        const identifier = 'example.synthetic.unlisted-action';
        const {data, actual} = await observe(page, record, identifier, 'Ordinary unknown control');
        assertUnknown(actual, data, identifier);
    }],
    ['builtin-registry/known-definition-precedence-control', async (page, record) => {
        const entries = {'is.workflow.actions.gettext': {title: 'External metadata does not replace the existing definition'}};
        const {data, actual} = await observe(page, record, 'is.workflow.actions.gettext', 'Known Text definition control', entries);
        assertDocument(actual, data); assert.deepEqual(actual.titles, ['Text', 'Text', 'Nothing']);
        assert.ok(actual.middleText.includes('Known Text control')); assert.equal(actual.lookupKind, 'object');
        await page.evaluate(() => document.fonts.ready);
        record.controlPNG = sha(await page.screenshot({path: resolve(output, 'known-definition-control.png'), fullPage: true, caret: 'initial'}));
    }],
];

const selectedIDs = process.env.PREVIEW_CASE_IDS ? JSON.parse(process.env.PREVIEW_CASE_IDS) : cases.map(([id]) => id);
assert.ok(Array.isArray(selectedIDs) && selectedIDs.length > 0 && new Set(selectedIDs).size === selectedIDs.length);
assert.ok(selectedIDs.every(id => cases.some(([available]) => available === id)));
const selectedCases = selectedIDs.map(id => cases.find(([available]) => available === id));
result.caseIDs = selectedIDs;
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    for (const [id, run] of selectedCases) {
        const record = {id, status: 'INCOMPLETE', pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 1100}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {record.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__builtin_registry`);
            await page.evaluate(async () => {
                window.api = await import('/src/main.ts'); window.renderer = await import('/src/render.ts');
                window.catalog = (await import('/src/actions.ts')).actions;
                window.catalogBefore = JSON.stringify(window.catalog); window.catalogEntries = Object.entries(window.catalog);
                if (!window.catalogEntries.length) throw new Error('Original built-in definitions missing');
            });
            await run(page, record); assert.deepEqual(record.pageErrors, []); record.status = 'PASS';
        } catch (error) {record.status = 'FAIL'; record.error = error.stack;}
        finally {await page.close(); result.cases.push(record);}
    }
    result.status = result.cases.length === selectedCases.length && result.cases.every(item => item.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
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
