import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Exercise the original renderer with JSON-compatible malformed metadata.
// Synthetic malformed values do not declare additional Apple wire formats.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'aggrandizement-types-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0').filter(Boolean).sort().map(name => [name, sha(readFileSync(resolve(root, name)))]));
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-aggrandizement-types-'));
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const result = {schema: 'preview-aggrandizement-types-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: inputs(), testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const server = await createServer({root, configFile: false, cacheDir, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'aggrandizement-types-original-renderer-host', configureServer(instance) {
        instance.middlewares.use((request, response, next) => {
            if (request.url !== '/__aggrandizement_types') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><div id="aggrandizement-preview-host" style="position:relative;width:900px;height:900px"></div></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const outputName = 'Synthetic output אב e\u0301 😀';
const uuid = index => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
const producerUUID = uuid(1);
const prefix = 'שלום 😀 ', suffix = ' סוף';
assert.equal(prefix.length, 8);
const reference = modifiers => ({Type: 'ActionOutput', OutputUUID: producerUUID, OutputName: outputName, Aggrandizements: modifiers});
const token = attachment => ({WFSerializationType: 'WFTextTokenString', Value: {
    string: prefix + '\uFFFC' + suffix, attachmentsByRange: {'{8, 1}': attachment},
}});
const wrap = (attachment, route) => route === 'token' ? token(attachment)
    : route === 'legacy' ? {Value: attachment}
        : route === 'variable' ? {Variable: {WFSerializationType: 'WFTextTokenAttachment', Value: attachment}}
            : {WFSerializationType: 'WFTextTokenAttachment', Value: attachment};
const documentFor = value => ({WFWorkflowName: 'Synthetic modifier Type qualification שלום', WFWorkflowActions: [
    {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: producerUUID, CustomOutputName: outputName, WFTextActionText: 'synthetic source'}},
    {WFWorkflowActionIdentifier: 'example.synthetic.modifier-type', WFWorkflowActionParameters: {UUID: uuid(2), Value: value}},
    {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(3)}},
]});

const observe = async (page, source, attachment) => JSON.parse(await page.evaluate(({sourceJSON, attachmentJSON}) => {
    const data = JSON.parse(sourceJSON), declared = JSON.parse(attachmentJSON), before = JSON.stringify(data);
    const oldCards = [...document.querySelectorAll('#aggrandizement-preview-host [data-action-index]')];
    const guard = {}, decoder = {};
    try {guard.value = window.modifierTypeReferenceGuard(declared);} catch (error) {guard.error = String(error.stack ?? error);}
    try {decoder.value = window.modifierTypeTokenDecoder({WFSerializationType: 'WFTextTokenString', Value: {
        string: 'שלום 😀 \uFFFC סוף', attachmentsByRange: {'{8, 1}': declared},
    }});} catch (error) {decoder.error = String(error.stack ?? error);}
    let renderError = null;
    try {
        if (window.aggrandizementTypePreviewInstance) window.aggrandizementTypePreviewInstance.load(data);
        else window.aggrandizementTypePreviewInstance = new window.ModifierTypeShortcutPreview({selector: '#aggrandizement-preview-host', data, header: true, meta: false, variables: false});
    } catch (error) {renderError = String(error.stack ?? error);}
    const cards = [...document.querySelectorAll('#aggrandizement-preview-host [data-action-index]')];
    const card = document.querySelector('#aggrandizement-preview-host [data-action-index="1"]');
    return JSON.stringify({sourceDocument: data, sourcePreserved: JSON.stringify(data) === before,
        previewData: window.aggrandizementTypePreviewInstance?.data ?? null, guard, decoder, renderError,
        catalogPreserved: JSON.stringify(window.modifierTypeActionCatalog) === window.modifierTypeCatalogBefore,
        contentTypesPreserved: JSON.stringify(window.modifierTypeContentTypes) === window.modifierTypeContentTypesBefore,
        header: document.querySelector('.sp-header-title')?.textContent,
        actionCount: document.querySelector('.sp-header-action-count')?.textContent,
        cards: cards.map(node => ({index: node.dataset.actionIndex, id: node.id, title: node.querySelector('.sp-action-title')?.textContent})),
        references: [...(card?.querySelectorAll('.sp-variable-value') ?? [])].map(node => ({label: node.lastElementChild?.textContent,
            href: node.getAttribute('href'), iconClass: node.querySelector('.sp-variable-icon')?.className})),
        raw: [...(card?.querySelectorAll('.sp-raw-value') ?? [])].map(node => node.textContent),
        valueSegments: [...(card?.querySelector('.sp-value')?.childNodes ?? [])].map(node => node.nodeType === Node.TEXT_NODE
            ? {text: node.nodeValue} : node.classList.contains('sp-variable-value')
                ? {reference: node.lastElementChild?.textContent} : {element: node.nodeName, text: node.textContent}),
        interpretedHTML: card?.querySelectorAll('b, script, img').length ?? 0,
        oldCardsDetached: oldCards.length ? oldCards.every(node => !node.isConnected) : null,
        diagnostics: window.aggrandizementTypePreviewInstance?.diagnostics ?? null});
}, {sourceJSON: JSON.stringify(source), attachmentJSON: JSON.stringify(attachment)}));

const assertPreserved = (state, source) => {
    assert.equal(state.renderError, null);
    assert.deepEqual(state.sourceDocument, source); assert.deepEqual(state.previewData, source);
    assert.equal(state.sourcePreserved, true); assert.equal(state.catalogPreserved, true); assert.equal(state.contentTypesPreserved, true);
    assert.equal(state.header, source.WFWorkflowName); assert.equal(state.actionCount, '3 actions');
    assert.deepEqual(state.cards, [
        {index: '0', id: 'action-' + uuid(1), title: 'Text'},
        {index: '1', id: 'action-' + uuid(2), title: 'example.synthetic.modifier-type'},
        {index: '2', id: 'action-' + uuid(3), title: 'Nothing'},
    ]);
    assert.deepEqual(state.diagnostics, []); assert.equal(state.interpretedHTML, 0);
    if (state.oldCardsDetached !== null) assert.equal(state.oldCardsDetached, true);
};
const assertOpaque = (state, value) => {
    assert.deepEqual(state.guard, {value: false}); assert.deepEqual(state.decoder, {value: null});
    assert.deepEqual(state.references, []); assert.deepEqual(state.raw, [JSON.stringify(value, null, 2)]);
};
const assertKnown = (state, attachment, label) => {
    assert.deepEqual(state.guard, {value: true});
    assert.deepEqual(state.decoder, {value: [{text: prefix}, {attachment}, {text: suffix}]});
    assert.deepEqual(state.references, [{label, href: '#action-' + producerUUID, iconClass: 'sp-action-icon sp-variable-icon icon-text_alignleft'}]);
    assert.deepEqual(state.raw, []);
};
const take = async (page, record, modifier, route, pngName) => {
    const attachment = reference(Array.isArray(modifier) ? modifier : [modifier]);
    const value = wrap(attachment, route), source = documentFor(value), state = await observe(page, source, attachment);
    const row = {source, attachment, route, value, actual: state};
    record.observations.push(row);
    if (pngName) {
        await page.evaluate(() => document.fonts.ready);
        row.png = {name: pngName, sha256: sha(await page.screenshot({path: resolve(output, pngName), fullPage: true, caret: 'initial'}))};
    }
    assertPreserved(state, source);
    return row;
};
const malformed = {Type: {toString: null, valueOf: null}, CoercionItemClass: 'WFStringContentItem'};
const coercedArray = {Type: ['WFCoercionVariableAggrandizement'], CoercionItemClass: 'WFStringContentItem'};
const invalid = (modifier, route, pngName) => async (page, record) => {
    const row = await take(page, record, modifier, route, pngName);
    assertOpaque(row.actual, row.value);
};
const cases = [
    ['aggrandizement-types/known-coercion-direct', async (page, record) => {
        for (const route of ['direct', 'legacy', 'variable']) {
            const row = await take(page, record, {Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFStringContentItem'}, route,
                route === 'direct' ? 'known-control.png' : undefined);
            assertKnown(row.actual, row.attachment, outputName + ' (Text)');
        }
    }],
    ['aggrandizement-types/object-type-direct', invalid(malformed, 'direct', 'object-type.png')],
    ['aggrandizement-types/object-type-token', invalid(malformed, 'token')],
    ['aggrandizement-types/array-type-direct', invalid(coercedArray, 'direct')],
    ['aggrandizement-types/array-type-token', invalid(coercedArray, 'token')],
    ['aggrandizement-types/null-type-direct', async (page, record) => {
        const modifiers = [null, false, 0, [], {}].map(Type => ({Type, PropertyName: 'keep <b>literal</b> אב😀'}));
        modifiers.push({PropertyName: 'missing Type remains whole'});
        for (const modifier of modifiers) {
            const row = await take(page, record, modifier, 'direct');
            assertOpaque(row.actual, row.value);
        }
    }],
    ['aggrandizement-types/unknown-type-token', invalid({Type: 'UnknownSynthetic', PropertyName: 'keep <b>literal</b> אב😀'}, 'token')],
    ['aggrandizement-types/known-property-token', async (page, record) => {
        const modifiers = [{Type: 'WFPropertyVariableAggrandizement', PropertyName: 'Name אב😀'},
            {Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: 'key e\u0301'},
            {Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFStringContentItem'}];
        const row = await take(page, record, modifiers, 'token');
        const label = outputName + ' (Name אב😀) (key e\u0301) (Text)';
        assertKnown(row.actual, row.attachment, label);
        assert.deepEqual(row.actual.valueSegments, [{text: prefix}, {reference: label}, {text: suffix}]);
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
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__aggrandizement_types`);
            await page.evaluate(async () => {
                window.ModifierTypeShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                const codec = await import('/src/token-string.ts');
                window.modifierTypeReferenceGuard = codec.isReferenceAttachment;
                window.modifierTypeTokenDecoder = codec.tokenStringSegments;
                window.modifierTypeActionCatalog = (await import('/src/actions.ts')).actions;
                window.modifierTypeContentTypes = (await import('/src/render.ts')).contentItemTypes;
                window.modifierTypeCatalogBefore = JSON.stringify(window.modifierTypeActionCatalog);
                window.modifierTypeContentTypesBefore = JSON.stringify(window.modifierTypeContentTypes);
                // Initialize once with known input. Later failed loads can then
                // still expose the exact assigned source without a new instance.
                window.aggrandizementTypePreviewInstance = new window.ModifierTypeShortcutPreview({selector: '#aggrandizement-preview-host',
                    data: {WFWorkflowName: 'Synthetic initial fixture', WFWorkflowActions: []}, header: true, meta: false, variables: false});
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
