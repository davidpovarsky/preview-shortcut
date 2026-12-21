import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

// Exercise the original public registry and renderer with explicit synthetic IDs.
// A nested property of an entry must not become an independently registered action.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'metadata-registry-browser-evidence');
await mkdir(output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort().map(p => [p, sha(readFileSync(resolve(root, p)))]));
const result = {schema: 'preview-metadata-registry-browser/1', startedUTC: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))), inputsBefore: inputs(), cases: [], pageErrors: [], status: 'INCOMPLETE'};
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const executablePath = process.env.CHROMIUM_EXECUTABLE;
result.browserSHA256 = executablePath ? sha(readFileSync(executablePath)) : null;
const cache = await mkdtemp(resolve(tmpdir(), 'preview-metadata-registry-'));
const server = await createServer({root, cacheDir: cache, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'metadata-registry-test-host', configureServer(server) {server.middlewares.use((request, response, next) => {
        if (request.url !== '/__registry_host') return next();
        response.writeHead(200, {'Content-Type': 'text/html'});
        response.end('<!doctype html><html><body><main style="width:860px;margin:16px"><div id="preview"></div></main></body></html>');
    });}}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cache]}}});

const caseIDs = [
    'metadata-registry/fresh-absence-of-reserved-identifiers',
    'metadata-registry/tuple-proto-entry-is-not-a-prototype',
    'metadata-registry/object-proto-entry-is-not-a-prototype',
    'metadata-registry/clear-restores-empty-registry-and-reloads',
    'metadata-registry/normalization-replacement-and-builtin-precedence',
    'metadata-registry/inherited-input-entries-are-not-registered',
];
function assertPreserved(actual) {
    for (const state of actual.snapshots) {
        assert.equal(state.sourcePreserved, true); assert.equal(state.previewPreserved, true);
        assert.equal(state.catalogPreserved, true); assert.equal(state.metadataInputPreserved, true);
        assert.equal(state.entryPrototypePreserved, true);
        assert.equal(state.count, '3 actions'); assert.equal(state.cards, 3);
        assert.deepEqual(state.indices, ['0', '1', '2']);
        assert.deepEqual(state.IDs, [1, 2, 3].map(n => 'action-00000000-0000-4000-8000-' + String(n).padStart(12, '0')));
        assert.equal(state.titles[0], 'Text'); assert.equal(state.titles[2], 'Nothing');
        assert.equal(state.interpretedHTML, 0); assert.ok(state.cardText.includes('אב e\u0301 😀 <b>literal</b>'));
        assert.deepEqual(state.diagnostics, []);
    }
}
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath}); result.browserVersion = browser.version();
    for (const [index, id] of caseIDs.entries()) {
        const row = {id, status: 'INCOMPLETE', pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1100, height: 950}});
        page.on('pageerror', error => {row.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/__registry_host');
            row.actual = await page.evaluate(async index => {
                const {ShortcutPreview} = await import('/src/main.ts');
                const api = await import('/src/metadata.ts');
                const {actions} = await import('/src/actions.ts');
                const catalogBefore = JSON.stringify(actions);
                const reserved = ['constructor', '__proto__', 'Is.Workflow.Actions.CONSTRUCTOR', 'toString', 'valueOf', 'hasOwnProperty', 'example.synthetic.absent'];
                const lookup = names => names.map(identifier => ({identifier, has: api.hasExternalMetadata(identifier), metadata: api.metadataFor(identifier)}));
                const shadow = 'example.synthetic.registry-shadow';
                const declared = 'example.synthetic.declared';
                let entries = {}, beforeEntries = '{}', entryPrototype = Object.getPrototypeOf(entries), preview;
                const snapshots = [];
                function register(value) {
                    entries = value; beforeEntries = JSON.stringify(value); entryPrototype = Object.getPrototypeOf(value);
                    api.registerActionMetadata(value);
                }
                function render(identifier) {
                    const data = {WFWorkflowName: 'Synthetic registry qualification שלום', WFWorkflowActions: [
                        {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000001', WFTextActionText: 'original source'}},
                        {WFWorkflowActionIdentifier: identifier, WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000002', Value: 'אב e\u0301 😀 <b>literal</b>'}},
                        {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000003'}},
                    ]}; const before = JSON.stringify(data); const previousCard = document.querySelector('[data-action-index="1"]');
                    if (preview) preview.load(data); else preview = new ShortcutPreview({selector: '#preview', data, header: true, meta: false, variables: false});
                    const cards = [...document.querySelectorAll('[data-action-index]')], card = cards[1];
                    const state = {data, sourcePreserved: JSON.stringify(data) === before, previewPreserved: JSON.stringify(preview.data) === before,
                        catalogPreserved: JSON.stringify(actions) === catalogBefore, metadataInputPreserved: JSON.stringify(entries) === beforeEntries,
                        entryPrototypePreserved: Object.getPrototypeOf(entries) === entryPrototype, cards: cards.length,
                        count: document.querySelector('.sp-header-action-count')?.textContent, IDs: cards.map(n => n.id),
                        indices: cards.map(n => n.getAttribute('data-action-index')), titles: cards.map(n => n.querySelector('.sp-action-title')?.textContent),
                        cardText: card?.textContent, cardHTML: card?.innerHTML, interpretedHTML: card?.querySelectorAll('b,script,img').length,
                        diagnostics: preview.diagnostics, previousCardDetached: previousCard ? !previousCard.isConnected : null};
                    snapshots.push(state); return state;
                }
                let before, after, own, expectedTitle;
                if (index === 0) {
                    // No clear call: this separately tests module initialization.
                    before = lookup(reserved); expectedTitle = shadow; render(shadow);
                } else if (index === 1 || index === 2) {
                    const profile = {title: 'Explicit reserved profile', icon: 'bolt', color: 'white', background: 'purple', params: {Value: 'ערך'}, [shadow]: {title: 'Unregistered nested profile'}};
                    register(index === 1 ? [['__proto__', profile]] : JSON.parse(JSON.stringify({['__proto__']: profile})));
                    own = api.metadataFor('__proto__'); after = lookup([shadow]); expectedTitle = shadow; render(shadow);
                } else if (index === 3) {
                    register([['__proto__', {[shadow]: {title: 'Unregistered nested profile'}}], [declared, {title: 'Before clear', params: {Value: 'Value'}}]]);
                    render(declared); api.clearActionMetadata(); after = lookup([...reserved, declared, shadow]); expectedTitle = declared; render(declared);
                } else if (index === 4) {
                    register({'IS.WORKFLOW.ACTIONS.EXAMPLE.SYNTHETIC.DECLARED': {title: 'First label'}});
                    register([['example.synthetic.declared', {title: 'כותרת אחרונה 😀', params: {Value: 'ערך'}}], ['constructor', {title: 'Explicit constructor'}], ['is.workflow.actions.gettext', {title: 'Must not replace built-in Text'}]]);
                    own = api.metadataFor('IS.WORKFLOW.ACTIONS.CONSTRUCTOR');
                    after = lookup([declared, 'IS.WORKFLOW.ACTIONS.EXAMPLE.SYNTHETIC.DECLARED']);
                    expectedTitle = 'כותרת אחרונה 😀'; render(declared);
                } else {
                    const inherited = {[shadow]: {title: 'Inherited input profile'}};
                    const map = Object.create(inherited); map[declared] = {title: 'Declared only', params: {Value: 'ערך'}};
                    register(map); after = lookup([shadow]); expectedTitle = shadow; render(shadow); render(declared);
                }
                await document.fonts.ready;
                return {before, after, own, expectedTitle, snapshots};
            }, index);
            assertPreserved(row.actual);
            const last = row.actual.snapshots.at(-1);
            if (index === 0) {
                for (const entry of row.actual.before) {assert.equal(entry.has, false); assert.equal(entry.metadata, null);}
                assert.equal(last.titles[1], row.actual.expectedTitle);
            } else if (index === 1 || index === 2) {
                assert.deepEqual(row.actual.own, {title: 'Explicit reserved profile', icon: 'bolt', color: 'white', background: 'purple', params: {Value: 'ערך'}});
                assert.deepEqual(row.actual.after, [{identifier: 'example.synthetic.registry-shadow', has: false, metadata: null}]);
                assert.equal(last.titles[1], row.actual.expectedTitle);
            } else if (index === 3) {
                assert.equal(row.actual.snapshots[0].titles[1], 'Before clear');
                assert.equal(last.previousCardDetached, true);
                for (const entry of row.actual.after) {assert.equal(entry.has, false); assert.equal(entry.metadata, null);}
                assert.equal(last.titles[1], row.actual.expectedTitle);
            } else if (index === 4) {
                assert.deepEqual(row.actual.own, {title: 'Explicit constructor', icon: undefined, color: undefined, background: undefined, params: {}});
                assert.ok(row.actual.after.every(entry => entry.has && entry.metadata.title === 'כותרת אחרונה 😀'));
                assert.equal(last.titles[1], row.actual.expectedTitle);
                row.controlPNG = sha(await page.screenshot({path: resolve(output, 'normalization-control.png'), fullPage: true, caret: 'initial'}));
                const after = await page.evaluate(() => document.querySelector('[data-action-index="1"]').innerHTML);
                assert.equal(after, last.cardHTML, 'Screenshot must not mutate the observed card');
            } else {
                assert.deepEqual(row.actual.after, [{identifier: 'example.synthetic.registry-shadow', has: false, metadata: null}]);
                assert.equal(row.actual.snapshots[0].titles[1], row.actual.expectedTitle);
                assert.equal(last.titles[1], 'Declared only'); assert.equal(last.previousCardDetached, true);
            }
            assert.deepEqual(row.pageErrors, []); row.status = 'PASS';
        } catch (error) {row.status = 'FAIL'; row.error = String(error.stack ?? error);}
        finally {await page.close(); result.cases.push(row);}
    }
    result.status = result.cases.length === caseIDs.length && result.cases.every(row => row.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL_ACTUAL_RENDERER';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = String(error.stack ?? error);}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cache, {recursive: true, force: true});
    try {result.inputsAfter = inputs(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter); if (!result.sourcesUnchanged) result.status = 'FAIL_SOURCE_MUTATED';}
    catch (error) {result.postflightError = String(error); result.status = 'FAIL_SOURCE_MUTATED';}
    result.finishedUTC = new Date().toISOString(); await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, cases: result.cases.map(({id, status, error}) => ({id, status, error})), sourcesUnchanged: result.sourcesUnchanged}));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}

