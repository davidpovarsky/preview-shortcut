// Opt-in actual-browser regression: node test/browser-input-labels.mjs
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const out = resolve(process.env.PREVIEW_EVIDENCE ?? await mkdtemp(resolve(tmpdir(), 'preview-input-labels-evidence-')));
const executable = process.env.CHROMIUM_EXECUTABLE ?? '/tmp/chromium';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0').filter(Boolean).sort().map(name => [name, hash(readFileSync(resolve(root, name)))]));
const result = {schema: 'preview-input-labels-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    testSHA256: hash(readFileSync(import.meta.filename)), inputsBefore: inputs(),
    cases: [], caseIDs: [], pageErrors: [], status: 'INCOMPLETE'};
await mkdir(out, {recursive: true});
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const cache = await mkdtemp(resolve(tmpdir(), 'preview-input-labels-browser-'));
const server = await createServer({root, configFile: false, cacheDir: cache, logLevel: 'error',
    resolve: {alias: {'~': resolve(root, 'src')}}, plugins: [{name: 'input-labels-host',
        configureServer(instance) {instance.middlewares.use((req, res, next) => {
            if (req.url !== '/__input_labels') return next();
            res.writeHead(200, {'Content-Type': 'text/html'});
            res.end('<!doctype html><html><body><div id="input-labels-host" style="position:relative;width:900px;min-height:900px"></div></body></html>');
        });}}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cache]}}});
let browser;
try {
    result.browserSHA256 = hash(readFileSync(executable));
    await server.listen();
    browser = await chromium.launch({executablePath: executable, headless: true});
    result.browserVersion = browser.version();
    const page = await browser.newPage({viewport: {width: 1000, height: 1100}});
    page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/__input_labels');
    const table = JSON.parse(await page.evaluate(async () => {
        const {ShortcutPreview} = await import('/src/main.ts');
        const {contentItemTypes} = await import('/src/render.ts');
        const {actions} = await import('/src/actions.ts');
        window.inputLabelsAcceptanceState = {ShortcutPreview, contentItemTypes, actions,
            typesBefore: JSON.stringify(contentItemTypes), catalogBefore: JSON.stringify(actions), instance: null};
        return JSON.stringify(contentItemTypes);
    }));
    const keys = Object.keys(table);
    assert.equal(keys.length, 20);
    assert.equal(table.WFStringContentItem, 'Text');
    result.originalContentClassTable = table;
    const unknownClass = 'example.synthetic.מחלקה e\u0301 😀 <b>literal</b>';
    const unknownWorkflow = 'example.synthetic.יעד e\u0301 😀 <b>literal</b>';
    const specs = [
        {id: 'input-labels/known-subset-control', variants: [
            {classes: ['WFStringContentItem', 'WFNumberContentItem'], workflows: ['ActionExtension', 'Watch'], expected: ['Text, Number', 'Share Sheet, Apple Watch']},
            {classes: ['WFNumberContentItem', 'WFStringContentItem'], workflows: ['Watch', 'ActionExtension'], expected: ['Number, Text', 'Apple Watch, Share Sheet']},
        ]},
        {id: 'input-labels/known-all20-control', screenshot: 'known-all20.png', variants: [
            {classes: keys, workflows: ['ActionExtension'], expected: ['Any', 'Share Sheet']},
            {classes: [...keys].reverse(), workflows: ['ActionExtension'], expected: ['Any', 'Share Sheet']},
        ]},
        {id: 'input-labels/twenty-duplicate-classes', variants: [
            {classes: Array(20).fill('WFStringContentItem'), workflows: ['ActionExtension'], expected: [Array(20).fill('Text').join(', '), 'Share Sheet']},
            {classes: [...keys, keys[0]], workflows: ['ActionExtension'], expected: [[...keys.map(key => table[key]), table[keys[0]]].join(', '), 'Share Sheet']},
        ]},
        {id: 'input-labels/twenty-with-unknown-class', variants: [
            {classes: [...keys.slice(0, -1), unknownClass], workflows: ['ActionExtension'], expected: [[...keys.slice(0, -1).map(key => table[key]), unknownClass].join(', '), 'Share Sheet']},
            {classes: [...keys, unknownClass], workflows: ['ActionExtension'], expected: [[...keys.map(key => table[key]), unknownClass].join(', '), 'Share Sheet']},
        ]},
        {id: 'input-labels/unknown-authored-labels', screenshot: 'unknown-authored.png', variants: [
            {classes: [unknownClass], workflows: [unknownWorkflow], expected: [unknownClass, unknownWorkflow]},
            {classes: ['WFStringContentItem', unknownClass, 'WFNumberContentItem'], workflows: ['Watch', unknownWorkflow, 'ActionExtension'], expected: ['Text, ' + unknownClass + ', Number', 'Apple Watch, ' + unknownWorkflow + ', Share Sheet']},
        ]},
        {id: 'input-labels/inherited-property-labels', variants: [
            {classes: ['constructor', 'toString', '__proto__'], workflows: ['constructor', 'toString', '__proto__'], expected: ['constructor, toString, __proto__', 'constructor, toString, __proto__']},
        ]},
        {id: 'input-labels/empty-arrays-control', variants: [
            {classes: [], workflows: [], expected: ['No', 'Nowhere']},
            {omitInputLists: true, expected: ['No', 'Nowhere']},
        ]},
        {id: 'input-labels/input-disabled-control', variants: [
            {classes: ['WFStringContentItem'], workflows: ['ActionExtension'], hasInput: false, expected: []},
            {classes: [unknownClass], workflows: [unknownWorkflow], hasInput: false, expected: []},
        ]},
    ];
    result.caseIDs = specs.map(row => row.id);
    assert.equal(new Set(result.caseIDs).size, 8);
    let originalCardBodies;
    for (const specification of specs) {
        const row = {id: specification.id, specification, observations: [], status: 'INCOMPLETE'};
        result.cases.push(row);
        try {
            for (const [variantIndex, fixture] of specification.variants.entries()) {
                const actual = JSON.parse(await page.evaluate(json => {
                    const fixture = JSON.parse(json), state = window.inputLabelsAcceptanceState;
                    const data = {WFWorkflowName: 'Synthetic input summary אב e\u0301 😀',
                        WFWorkflowHasShortcutInputVariables: fixture.hasInput ?? true,
                        ...(!fixture.omitInputLists ? {WFWorkflowInputContentItemClasses: fixture.classes, WFWorkflowTypes: fixture.workflows} : {}),
                        WFWorkflowActions: [
                            {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000001', WFTextActionText: 'Preserved synthetic source אב😀'}},
                            {WFWorkflowActionIdentifier: 'example.synthetic.input-summary', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000002', Value: 'literal <b>value</b>'}},
                            {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000003'}},
                        ]};
                    const sourceJSON = JSON.stringify(data);
                    const host = document.querySelector('#input-labels-host');
                    const oldRoot = host.querySelector('.sp-container');
                    const oldCards = [...host.querySelectorAll('[data-action-index]')];
                    const operation = state.instance ? 'load' : 'constructor';
                    if (state.instance) state.instance.load(data);
                    else state.instance = new state.ShortcutPreview({selector: '#input-labels-host', data, header: true, meta: true, variables: false});
                    const newRoot = host.querySelector('.sp-container');
                    const input = host.querySelector('#shortcut-input');
                    const header = input?.querySelector('.action-header .item-title > div');
                    const cards = [...host.querySelectorAll('[data-action-index]')];
                    const bounds = input?.getBoundingClientRect();
                    return JSON.stringify({sourceJSON, source: data, previewSource: state.instance.data,
                        sourcePreserved: JSON.stringify(data) === sourceJSON, previewPreserved: JSON.stringify(state.instance.data) === sourceJSON,
                        catalogPreserved: JSON.stringify(state.actions) === state.catalogBefore,
                        contentTypesPreserved: JSON.stringify(state.contentItemTypes) === state.typesBefore,
                        operation, hostPreserved: host === document.querySelector('#input-labels-host'),
                        rootReplaced: !oldRoot || oldRoot !== newRoot,
                        oldRootDetached: !oldRoot || !oldRoot.isConnected,
                        newRootConnected: newRoot?.isConnected === true,
                        oldCardsDetached: oldCards.every(card => !card.isConnected),
                        inputCardCount: host.querySelectorAll('#shortcut-input').length,
                        values: header ? [...header.children].filter(x => x.classList.contains('sp-value') || x.classList.contains('sp-placeholder-value')).map(x => x.textContent) : [],
                        inputText: input?.textContent ?? null, inputHTML: input?.innerHTML ?? null,
                        inputBounds: bounds ? {x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height} : null,
                        interpretedInputMarkup: input?.querySelectorAll('b, script, img').length ?? 0,
                        actionCount: cards.length, countLabel: host.querySelector('.sp-header-action-count')?.textContent,
                        actionTitles: cards.map(x => x.querySelector('.sp-action-title')?.textContent),
                        actionIndices: cards.map(x => x.getAttribute('data-action-index')), actionIDs: cards.map(x => x.id),
                        actionBodies: cards.map(x => x.innerHTML), diagnostics: state.instance.diagnostics});
                }, JSON.stringify(fixture)));
                row.observations.push(actual);
                if (variantIndex === 0 && specification.screenshot) {
                    await page.evaluate(() => document.fonts.ready);
                    const path = resolve(out, specification.screenshot);
                    await page.locator('#input-labels-host').screenshot({path, animations: 'disabled', caret: 'initial'});
                    row.screenshot = {name: specification.screenshot, sha256: hash(readFileSync(path)), bytes: readFileSync(path).length};
                }
            }
            // Capture every variant before asserting, preserving both causal observations on the original renderer.
            for (const [index, actual] of row.observations.entries()) {
                const fixture = specification.variants[index];
                for (const key of ['sourcePreserved', 'previewPreserved', 'catalogPreserved', 'contentTypesPreserved', 'hostPreserved', 'rootReplaced', 'oldRootDetached', 'newRootConnected', 'oldCardsDetached']) assert.equal(actual[key], true, key);
                assert.equal(JSON.stringify(actual.source), actual.sourceJSON);
                assert.equal(JSON.stringify(actual.previewSource), actual.sourceJSON);
                assert.equal(actual.actionCount, 3); assert.equal(actual.countLabel, '3 actions');
                assert.deepEqual(actual.actionIndices, ['0', '1', '2']); assert.equal(actual.actionTitles.at(-1), 'Nothing');
                assert.deepEqual(actual.actionIDs, [1, 2, 3].map(n => 'action-00000000-0000-4000-8000-' + String(n).padStart(12, '0')));
                originalCardBodies ??= actual.actionBodies;
                assert.deepEqual(actual.actionBodies, originalCardBodies);
                assert.deepEqual(actual.diagnostics, []); assert.equal(actual.interpretedInputMarkup, 0);
                assert.equal(actual.inputCardCount, fixture.hasInput === false ? 0 : 1);
                if (fixture.hasInput !== false) {
                    assert.equal(actual.values.length, 2);
                    assert.ok(Number.isFinite(actual.inputBounds.width) && Number.isFinite(actual.inputBounds.height));
                    assert.ok(actual.inputBounds.width > 0 && actual.inputBounds.height > 0);
                }
                assert.deepEqual(actual.values, fixture.expected, 'Input summary must preserve exact labels and require the complete unique known set for Any');
            }
            row.status = 'PASS';
        } catch (error) {row.status = 'FAIL'; row.error = String(error.stack ?? error);}
    }
    assert.deepEqual(result.pageErrors, []);
    result.status = result.cases.every(row => row.status === 'PASS') ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
} catch (error) {result.status = 'FAIL_BROWSER_SETUP'; result.error = String(error.stack ?? error);}
finally {
    result.cleanupErrors = [];
    for (const [name, close] of [['browser', () => browser?.close()], ['server', () => server.close()], ['cache', () => rm(cache, {recursive: true, force: true})]]) {
        try {await close();} catch (error) {result.cleanupErrors.push({name, error: String(error)});}
    }
    try {result.inputsAfter = inputs(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);}
    catch (error) {result.sourcesUnchanged = false; result.sourcePostflightError = String(error);}
    result.finishedUTC = new Date().toISOString();
    await writeFile(resolve(out, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, cases: result.cases.map(row => ({id: row.id, status: row.status, observations: row.observations.length})),
        sourcesUnchanged: result.sourcesUnchanged, receiptSHA256: hash(readFileSync(resolve(out, 'result.original.json')))}));
    if (result.status !== 'PASS_ACTUAL_RENDERER' || !result.sourcesUnchanged || result.cleanupErrors.length) process.exitCode = 1;
}
