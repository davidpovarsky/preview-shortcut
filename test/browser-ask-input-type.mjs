// Opt-in actual-browser regression: node test/browser-ask-input-type.mjs
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const out = resolve(process.env.PREVIEW_EVIDENCE ?? await mkdtemp(resolve(tmpdir(), 'preview-ask-input-type-')));
const executable = process.env.CHROMIUM_EXECUTABLE ?? '/tmp/chromium';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0').filter(Boolean).sort().map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-ask-input-type-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))), inputsBefore: inputs(),
    caseIDs: [], cases: [], pageErrors: [], cleanupErrors: [], status: 'INCOMPLETE'};
await mkdir(out, {recursive: true});
let server, browser, cacheDir;
try {
    const require = createRequire(resolve(root, 'package.json'));
    const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
    const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
    cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-ask-input-type-vite-'));
    server = await createServer({root, cacheDir, configFile: false, logLevel: 'error',
        resolve: {alias: {'~': resolve(root, 'src')}},
        plugins: [{name: 'ask-input-type-host', configureServer(instance) {
            instance.middlewares.use((request, response, next) => {
                if (request.url !== '/__ask_input_type') return next();
                response.writeHead(200, {'Content-Type': 'text/html'});
                response.end('<!doctype html><html><body><div id="no-input-host" style="position:relative;width:900px;min-height:900px"></div></body></html>');
            });
        }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
    result.browserSHA256 = sha(readFileSync(executable));
    await server.listen();
    browser = await chromium.launch({executablePath: executable, headless: true});
    result.browserVersion = browser.version();
    const page = await browser.newPage({viewport: {width: 1000, height: 1100}});
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__ask_input_type`);
    const metadata = {'example.synthetic.no-input-behavior': {title: 'Payload', params: {Value: 'Payload'}}};
    await page.evaluate(async metadataJSON => {
        const api = await import('/src/main.ts');
        const {actions} = await import('/src/actions.ts');
        const {contentItemTypes} = await import('/src/render.ts');
        const metadata = JSON.parse(metadataJSON);
        api.clearActionMetadata(); api.registerActionMetadata(metadata);
        window.askInputTypeAcceptance = {api, actions, contentItemTypes, metadata,
            catalogJSON: JSON.stringify(actions), typesJSON: JSON.stringify(contentItemTypes), metadataJSON,
            instance: null, host: document.querySelector('#no-input-host')};
    }, JSON.stringify(metadata));
    const specs = [
        {
            "id": "compiler-boolean-class",
            "variants": [
                {
                    "wire": {
                        "Name": "WFWorkflowNoInputBehaviorAskForInput",
                        "Parameters": {
                            "ItemClass": "WFBooleanContentItem"
                        }
                    },
                    "expectedValues": [
                        "Ask For",
                        "WFBooleanContentItem"
                    ]
                }
            ],
            "screenshot": "compiler-boolean-class.png"
        },
        {
            "id": "unknown-literal-class",
            "variants": [
                {
                    "wire": {
                        "Name": "WFWorkflowNoInputBehaviorAskForInput",
                        "Parameters": {
                            "ItemClass": "WFCustomשלום<b>type</b>"
                        }
                    },
                    "expectedValues": [
                        "Ask For",
                        "WFCustomשלום<b>type</b>"
                    ]
                }
            ],
            "screenshot": "unknown-literal-class.png"
        },
        {
            "id": "inherited-constructor-class",
            "variants": [
                {
                    "wire": {
                        "Name": "WFWorkflowNoInputBehaviorAskForInput",
                        "Parameters": {
                            "ItemClass": "constructor"
                        }
                    },
                    "expectedValues": [
                        "Ask For",
                        "constructor"
                    ]
                }
            ]
        },
        {
            "id": "inherited-prototype-class",
            "variants": [
                {
                    "wire": {
                        "Name": "WFWorkflowNoInputBehaviorAskForInput",
                        "Parameters": {
                            "ItemClass": "__proto__"
                        }
                    },
                    "expectedValues": [
                        "Ask For",
                        "__proto__"
                    ]
                }
            ]
        },
        {
            "id": "known-text-control",
            "variants": [
                {
                    "wire": {
                        "Name": "WFWorkflowNoInputBehaviorAskForInput",
                        "Parameters": {
                            "ItemClass": "WFStringContentItem"
                        }
                    },
                    "expectedValues": [
                        "Ask For",
                        "Text"
                    ]
                }
            ],
            "screenshot": "known-text-control.png"
        },
        {
            "id": "missing-class-control",
            "variants": [
                {
                    "wire": {
                        "Name": "WFWorkflowNoInputBehaviorAskForInput",
                        "Parameters": {}
                    },
                    "expectedValues": [
                        "Ask For"
                    ]
                }
            ]
        }
    ];
    result.caseIDs = specs.map(row => row.id);
    assert.equal(new Set(result.caseIDs).size, 6);
    let originalCardBodies, observationIndex = 0;
    for (const spec of specs) {
        const row = {id: spec.id, specification: spec, observations: [], status: 'INCOMPLETE'};
        result.cases.push(row);
        try {
            for (const [variantIndex, fixture] of spec.variants.entries()) {
                const data = {WFWorkflowName: 'Synthetic no-input behavior אב e\u0301 😀',
                    WFWorkflowHasShortcutInputVariables: true,
                    WFWorkflowInputContentItemClasses: ['WFStringContentItem'], WFWorkflowTypes: ['ActionExtension'],
                    WFWorkflowActions: [
                        {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000001', WFTextActionText: 'Preserved synthetic source אב😀'}},
                        {WFWorkflowActionIdentifier: 'example.synthetic.no-input-behavior', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000002', Value: 'literal <b>value</b> אב😀'}},
                        {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000003'}},
                    ]};
                if (!fixture.omitBehavior) data.WFWorkflowNoInputBehavior = fixture.wire;
                const documentJSON = JSON.stringify(data);
                const actual = JSON.parse(await page.evaluate(documentJSON => {
                    const data = JSON.parse(documentJSON), state = window.askInputTypeAcceptance;
                    const host = document.querySelector('#no-input-host');
                    const oldRoot = host.querySelector('.sp-container'), oldInput = host.querySelector('#shortcut-input');
                    const oldCards = [...host.querySelectorAll('[data-action-index]')];
                    const operation = state.instance ? 'load' : 'constructor';
                    if (state.instance) state.instance.load(data);
                    else state.instance = new state.api.ShortcutPreview({selector: '#no-input-host', data, header: true, meta: true, variables: false});
                    const newRoot = host.querySelector('.sp-container'), input = host.querySelector('#shortcut-input');
                    const label = input?.querySelector('.sp-output-surface-behavior'), values = label?.nextElementSibling;
                    const cards = [...host.querySelectorAll('[data-action-index]')];
                    const rect = values?.getBoundingClientRect(), style = values ? getComputedStyle(values) : null;
                    return JSON.stringify({documentJSON, source: data, previewSource: state.instance.data,
                        sourcePreserved: JSON.stringify(data) === documentJSON && JSON.stringify(state.instance.data) === documentJSON,
                        metadataPreserved: JSON.stringify(state.metadata) === state.metadataJSON,
                        catalogPreserved: JSON.stringify(state.actions) === state.catalogJSON,
                        typesPreserved: JSON.stringify(state.contentItemTypes) === state.typesJSON,
                        operation, hostPreserved: state.host === host,
                        rootReplaced: !oldRoot || oldRoot !== newRoot, oldRootDetached: !oldRoot || !oldRoot.isConnected,
                        newRootConnected: newRoot?.isConnected === true, oldCardsDetached: oldCards.every(card => !card.isConnected),
                        oldInputDetached: !oldInput || !oldInput.isConnected,
                        inputCount: host.querySelectorAll('#shortcut-input').length,
                        labels: [...(input?.querySelectorAll('.sp-output-surface-behavior') ?? [])].map(node => node.textContent),
                        behaviorValues: values ? [...values.children].map(node => node.textContent) : [],
                        behaviorHTML: values?.outerHTML ?? null, inputHTML: input?.outerHTML ?? null,
                        interpretedResponseMarkup: values?.querySelectorAll('b, script, img').length ?? 0,
                        behaviorBounds: rect ? {x: rect.x, y: rect.y, width: rect.width, height: rect.height} : null,
                        behaviorVisible: !!rect && rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0
                            && rect.left < innerWidth && rect.top < innerHeight && style.display !== 'none' && style.visibility !== 'hidden',
                        cards: cards.length, indices: cards.map(node => node.dataset.actionIndex), ids: cards.map(node => node.id),
                        count: host.querySelector('.sp-header-action-count')?.textContent,
                        titles: cards.map(node => node.querySelector('.sp-action-title')?.textContent ?? ''),
                        cardBodies: cards.map(node => node.innerHTML), diagnostics: state.instance.diagnostics});
                }, documentJSON));
                row.observations.push({fixture, expectedDocument: data, actual, observationIndex: observationIndex++});
                if (variantIndex === 0 && spec.screenshot) {
                    await page.evaluate(() => document.fonts.ready);
                    const bytes = await page.screenshot({path: resolve(out, spec.screenshot), fullPage: true, caret: 'initial'});
                    row.screenshot = {name: spec.screenshot, bytes: bytes.length, sha256: sha(bytes)};
                }
            }
            // Retain each original observation before asserting a behavior mismatch.
            for (const {fixture, expectedDocument, actual, observationIndex} of row.observations) {
                assert.deepEqual(actual.source, expectedDocument); assert.deepEqual(actual.previewSource, expectedDocument);
                for (const key of ['sourcePreserved', 'metadataPreserved', 'catalogPreserved', 'typesPreserved', 'hostPreserved',
                    'rootReplaced', 'oldRootDetached', 'newRootConnected', 'oldCardsDetached', 'oldInputDetached', 'behaviorVisible']) assert.equal(actual[key], true, key);
                assert.equal(actual.operation, observationIndex === 0 ? 'constructor' : 'load');
                assert.equal(actual.inputCount, 1); assert.deepEqual(actual.labels, ["If there's nowhere to output:"]);
                assert.equal(actual.cards, 3); assert.equal(actual.count, '3 actions');
                assert.deepEqual(actual.indices, ['0', '1', '2']); assert.deepEqual(actual.titles, ['Text', 'Payload', 'Nothing']);
                assert.deepEqual(actual.ids, expectedDocument.WFWorkflowActions.map(action => 'action-' + action.WFWorkflowActionParameters.UUID));
                assert.deepEqual(actual.diagnostics, []); assert.equal(actual.interpretedResponseMarkup, 0);
                originalCardBodies ??= actual.cardBodies; assert.deepEqual(actual.cardBodies, originalCardBodies);
                assert.ok(Object.values(actual.behaviorBounds).every(Number.isFinite));
                assert.deepEqual(actual.behaviorValues, fixture.expectedValues);
            }
            row.status = 'PASS';
        } catch (error) {row.status = 'FAIL'; row.error = error.stack;}
    }
    assert.equal(result.cases.reduce((count, row) => count + row.observations.length, 0), 6);
    assert.deepEqual(result.pageErrors, []);
    result.status = result.cases.every(row => row.status === 'PASS') ? 'PASS' : 'FAIL';
} catch (error) {result.status = 'FAIL'; result.error = error.stack;}
finally {
    for (const [name, close] of [['browser', () => browser?.close()], ['server', () => server?.close()],
        ['cache', () => cacheDir ? rm(cacheDir, {recursive: true, force: true}) : undefined]]) {
        try {await close();} catch (error) {result.cleanupErrors.push({name, error: error.stack});}
    }
    try {result.inputsAfter = inputs(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);}
    catch (error) {result.postflightError = error.stack; result.sourcesUnchanged = false;}
    if (!result.sourcesUnchanged) result.status = 'FAIL_SOURCE_MUTATED';
    if (result.cleanupErrors.length) result.status = 'FAIL_CLEANUP';
    result.finishedUTC = new Date().toISOString();
    await writeFile(resolve(out, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, cases: result.cases.map(row => ({id: row.id, status: row.status, observations: row.observations.length})),
        sourcesUnchanged: result.sourcesUnchanged, pageErrors: result.pageErrors,
        receiptSHA256: sha(readFileSync(resolve(out, 'result.original.json')))}));
    if (result.status !== 'PASS') process.exitCode = 1;
}
