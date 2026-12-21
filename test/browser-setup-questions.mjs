import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Exercise the actual public constructor/load API and original Framework7
// Setup tab. Synthetic unknown identifiers are test data, not Apple metadata.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'setup-questions-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-setup-questions-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-setup-questions-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'setup-questions-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__setup_host') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><form id="host-form"><div id="preview" style="position:relative;min-height:300px"></div></form></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
const identifier = 'example.synthetic.setup-opaque';
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const question = (ActionIndex = 0, Text = 'Original question שלום e\u0301 😀 <b>literal</b>') => ({
    ActionIndex, Category: 'Parameter', ParameterKey: 'WFTextActionText', Text, DefaultValue: 'Original answer e\u0301 😀 <b>literal</b>',
});
const workflow = questions => ({WFWorkflowName: 'Setup source שלום e\u0301 😀', WFWorkflowImportQuestions: questions,
    WFWorkflowActions: [
        {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid(1), WFTextActionText: 'synthetic producer'}},
        {WFWorkflowActionIdentifier: identifier, WFWorkflowActionParameters: {UUID: uuid(2), Payload: {Opaque: 'keep every field'}}},
        {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(3)}},
    ]});
const snapshot = page => page.evaluate(() => {
    const root = document.querySelector('#preview'), modal = root.querySelector('.sp-modal');
    const setup = modal?.querySelectorAll('.tabs > .tab')[1];
    const describe = row => ({index: row.getAttribute('data-import-question-index'), text: row.textContent,
        title: row.querySelector('.item-title strong')?.textContent, icon: row.querySelector('.item-media .f7-icons')?.textContent,
        iconStyle: row.querySelector('.item-media .sp-action-icon')?.getAttribute('style'),
        values: [...row.querySelectorAll('.sp-unstyled-value')].map(node => node.textContent),
        raw: [...row.querySelectorAll('.sp-raw-value')].map(node => node.textContent),
        diagnostics: [...row.querySelectorAll('[role="note"]')].map(node => node.textContent),
        html: row.innerHTML, frame: row.getBoundingClientRect().toJSON()});
    const cards = [...root.querySelectorAll('[data-action-index]')];
    return {input: window.setupInput, data: window.preview?.data, inputPreserved: JSON.stringify(window.setupInput) === window.setupInputBefore,
        catalogPreserved: JSON.stringify(window.setupCatalog) === window.setupCatalogBefore,
        metadataPreserved: JSON.stringify(window.setupMetadata) === window.setupMetadataBefore,
        cards: cards.length, count: root.querySelector('.sp-header-action-count')?.textContent ?? null,
        cardIndices: cards.map(node => node.getAttribute('data-action-index')), cardIDs: cards.map(node => node.id),
        cardTitles: cards.map(node => node.querySelector('.sp-action-title')?.textContent),
        cardRaw: [...root.querySelectorAll('.card .sp-raw-value')].map(node => node.textContent),
        rows: setup ? [...setup.querySelectorAll(':scope > .list > ul > li')].map(describe) : [],
        setup: setup ? {active: setup.classList.contains('tab-active'), display: getComputedStyle(setup).display,
            text: setup.textContent, html: setup.innerHTML, interpretedHTML: setup.querySelectorAll('b,script,img').length,
            frame: setup.getBoundingClientRect().toJSON()} : null,
        modalVisible: !!modal && getComputedStyle(modal).display !== 'none', submitCount: window.submitCount,
        diagnostics: window.preview?.diagnostics, fullHTML: root.innerHTML};
});
const create = async (page, test, data, {metadata = {}, meta = true} = {}) => {
    test.document = data; test.metadata = metadata;
    test.creation = await page.evaluate(({data, metadata, meta}) => {
        window.setupInput = data; window.setupInputBefore = JSON.stringify(data);
        window.setupMetadata = metadata; window.setupMetadataBefore = JSON.stringify(metadata);
        window.setupMetadataAPI.clearActionMetadata(); window.setupMetadataAPI.registerActionMetadata(metadata);
        try {
            window.preview = new window.ShortcutPreview({selector: '#preview', data, header: true, meta, variables: false,
                framework7: window.preview?.framework7});
            return {error: null};
        } catch (error) {return {error: error.stack};}
    }, {data, metadata, meta});
    test.initial = await snapshot(page);
    assert.equal(test.initial.inputPreserved, true); assert.equal(test.initial.catalogPreserved, true); assert.equal(test.initial.metadataPreserved, true);
    assert.equal(test.creation.error, null, 'The original import-question value must not abort construction');
};
const openSetup = async page => {
    await page.locator('#preview .sp-open-details').click();
    await page.locator('#preview .sp-modal .tab-link').filter({hasText: /^Setup$/}).click();
};
const assertDocument = (state, data) => {
    assert.deepEqual(state.input, data); assert.deepEqual(state.data, data); assert.equal(state.inputPreserved, true);
    assert.equal(state.catalogPreserved, true); assert.equal(state.metadataPreserved, true); assert.equal(state.submitCount, 0);
    assert.equal(state.cards, data.WFWorkflowActions.length); assert.equal(state.count, `${data.WFWorkflowActions.length} actions`);
    assert.deepEqual(state.cardIndices, data.WFWorkflowActions.map((_, i) => String(i)));
    assert.deepEqual(state.cardIDs, data.WFWorkflowActions.map(action => 'action-' + action.WFWorkflowActionParameters.UUID));
    assert.deepEqual(state.diagnostics, []);
    if (data.WFWorkflowActions.length) {
        assert.equal(state.cardTitles.at(-1), 'Nothing'); assert.deepEqual(state.cardRaw.map(JSON.parse), [{Opaque: 'keep every field'}]);
    }
};
const assertSetup = (state, data, rows) => {
    assertDocument(state, data); assert.equal(state.modalVisible, true); assert.equal(state.setup.active, true);
    assert.equal(state.setup.display, 'block'); assert.equal(state.rows.length, rows); assert.equal(state.setup.interpretedHTML, 0);
};
const assertRaw = (row, value, index) => {
    assert.equal(row.index, index === undefined ? null : String(index)); assert.equal(row.raw.length, 1);
    assert.deepEqual(JSON.parse(row.raw[0]), value); assert.equal(row.diagnostics.length, 1);
};
const cases = [
    ['setup-questions/known-question-control', async (page, test) => {
        const data = workflow([question()]); await create(page, test, data); await openSetup(page); test.after = await snapshot(page);
        assertSetup(test.after, data, 1); assert.equal(test.after.rows[0].title, 'Text');
        assert.deepEqual(test.after.rows[0].values, [data.WFWorkflowImportQuestions[0].Text, data.WFWorkflowImportQuestions[0].DefaultValue]);
        assert.deepEqual(test.after.rows[0].raw, []); await page.evaluate(() => document.fonts.ready);
        result.controlScreenshotSHA256 = sha(await page.screenshot({path: resolve(output, 'known-question-control.png'), fullPage: true, caret: 'initial'}));
    }],
    ['setup-questions/unknown-action-stays-visible', async (page, test) => {
        const data = workflow([question(1)]); await create(page, test, data); await openSetup(page); test.after = await snapshot(page);
        assertSetup(test.after, data, 1); assert.equal(test.after.rows[0].title, identifier); assert.equal(test.after.rows[0].icon, 'gear');
        assert.equal(test.after.rows[0].index, '0'); assert.deepEqual(test.after.rows[0].values, [data.WFWorkflowImportQuestions[0].Text, data.WFWorkflowImportQuestions[0].DefaultValue]);
        await page.evaluate(() => document.fonts.ready);
        result.unknownScreenshotSHA256 = sha(await page.screenshot({path: resolve(output, 'unknown-question.png'), fullPage: true, caret: 'initial'}));
    }],
    ['setup-questions/existing-external-metadata', async (page, test) => {
        const data = workflow([question(1)]), metadata = {[identifier]: {title: 'Host title שלום e\u0301 😀 <b>literal</b>', icon: 'star_fill', color: 'white', background: '#123456'}};
        await create(page, test, data, {metadata}); await openSetup(page); test.after = await snapshot(page);
        assertSetup(test.after, data, 1); assert.equal(test.after.rows[0].title, metadata[identifier].title);
        assert.equal(test.after.rows[0].icon, 'star_fill'); assert.ok(test.after.rows[0].iconStyle.includes('rgb(18, 52, 86)'));
        assert.equal(test.after.rows[0].index, '0'); assert.deepEqual(test.after.rows[0].values, [data.WFWorkflowImportQuestions[0].Text, data.WFWorkflowImportQuestions[0].DefaultValue]);
    }],
    ['setup-questions/unresolved-indices-remain-raw', async (page, test) => {
        const questions = [question(99), question(-1), question(0.5), question('0'), question(true), question()];
        const data = workflow(questions); await create(page, test, data); await openSetup(page); test.after = await snapshot(page);
        assertSetup(test.after, data, questions.length); questions.slice(0, -1).forEach((value, index) => assertRaw(test.after.rows[index], value, index));
        assert.equal(test.after.rows.at(-1).title, 'Text'); assert.equal(test.after.rows.at(-1).index, '5');
    }],
    ['setup-questions/malformed-rows-preserve-order', async (page, test) => {
        const questions = [question(), null, 'opaque question <b>text</b>', {}, {...question(), Opaque: {keep: ['שלום', false, 0]}}, question(0, 'last question')];
        const data = workflow(questions); await create(page, test, data); await openSetup(page); test.after = await snapshot(page);
        assertSetup(test.after, data, questions.length); questions.slice(1, -1).forEach((value, offset) => assertRaw(test.after.rows[offset + 1], value, offset + 1));
        assert.equal(test.after.rows[0].title, 'Text'); assert.equal(test.after.rows.at(-1).values[0], 'last question');
        assert.deepEqual(test.after.rows.map(row => row.index), questions.map((_, i) => String(i)));
    }],
    ['setup-questions/malformed-collection-remains-raw', async (page, test) => {
        const collection = {Questions: [question()], Opaque: '<b>whole collection</b>'};
        const data = workflow(collection); await create(page, test, data); await openSetup(page); test.after = await snapshot(page);
        assertSetup(test.after, data, 1); assertRaw(test.after.rows[0], collection); // No invented array index.
    }],
    ['setup-questions/rich-preview-failure-isolated', async (page, test) => {
        const reference = {...question(), DefaultValue: {WFSerializationType: 'WFTextTokenAttachment', Value: {Type: 'ActionOutput', OutputUUID: uuid(1), OutputName: 'producer'}}};
        const data = workflow([reference, question(0, 'next question survives')]); await create(page, test, data); await openSetup(page); test.after = await snapshot(page);
        assertSetup(test.after, data, 2); assertRaw(test.after.rows[0], reference, 0);
        assert.match(test.after.rows[0].diagnostics[0], /value preview could not be displayed/);
        assert.equal(test.after.rows[1].values[0], 'next question survives'); assert.equal(test.after.rows[1].index, '1');
        // This proves preservation after the original rich renderer throws
        // before action context exists; it is not rich-reference acceptance.
    }],
    ['setup-questions/reload-preserves-current-questions', async (page, test) => {
        const data = workflow([question(1)]); await create(page, test, data); await openSetup(page); test.beforeReload = await snapshot(page);
        const next = workflow([question(0, 'current first'), question(99, 'current unresolved')]); next.WFWorkflowName = 'Reloaded setup'; test.nextDocument = next;
        test.reload = await page.evaluate(data => {
            const old = document.querySelector('#preview .tabs > .tab:nth-child(2)');
            window.setupInput = data; window.setupInputBefore = JSON.stringify(data); window.preview.load(data);
            return {oldDetached: !old.isConnected};
        }, next); await openSetup(page); test.after = await snapshot(page);
        assertSetup(test.after, next, 2); assert.equal(test.reload.oldDetached, true); assert.equal(test.after.rows[0].values[0], 'current first');
        assertRaw(test.after.rows[1], next.WFWorkflowImportQuestions[1], 1); assert.equal(test.after.setup.text.includes('Original question'), false);
    }],
    ['setup-questions/empty-absent-and-disabled-controls', async (page, test) => {
        const empty = workflow([]); empty.WFWorkflowActions = []; await create(page, test, empty); await openSetup(page); test.empty = await snapshot(page);
        assertSetup(test.empty, empty, 1); assert.equal(test.empty.rows[0].text, 'No import questions');
        const absent = workflow(undefined); delete absent.WFWorkflowImportQuestions; await create(page, test, absent); await openSetup(page); test.absent = await snapshot(page);
        assertSetup(test.absent, absent, 0);
        const disabled = workflow([question(1)]); await create(page, test, disabled, {meta: false}); test.after = await snapshot(page);
        assertDocument(test.after, disabled); assert.equal(test.after.setup, null); assert.equal(test.after.modalVisible, false);
    }],
];
let browser;
try {
    assert.equal(new Set(cases.map(([id]) => id)).size, 9);
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath}); result.browserVersion = browser.version();
    for (const [id, run] of cases) {
        const test = {id, status: 'INCOMPLETE', pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 900}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {test.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__setup_host`);
            await page.evaluate(async () => {
                window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                window.setupMetadataAPI = await import('/src/metadata.ts');
                window.setupCatalog = (await import('/src/actions.ts')).actions;
                if (!window.setupCatalog || !Object.keys(window.setupCatalog).length) throw new Error('Original action registry missing');
                window.setupCatalogBefore = JSON.stringify(window.setupCatalog); window.submitCount = 0;
                document.querySelector('#host-form').addEventListener('submit', event => {window.submitCount++; event.preventDefault();});
            });
            await run(page, test); assert.deepEqual(test.pageErrors, []); test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = error.stack;}
        finally {await page.close(); result.cases.push(test);}
    }
    result.status = result.cases.length === 9 && result.cases.every(test => test.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = error.stack;}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    try {result.inputsAfter = hashes(); result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);}
    catch (error) {result.postflightError = error.stack; result.sourceBytesPreserved = false;}
    if (!result.sourceBytesPreserved) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedAt = new Date().toISOString(); await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, browser: result.browserVersion, sourceBytesPreserved: result.sourceBytesPreserved, cases: result.cases.map(test => ({id: test.id, status: test.status, error: test.error}))}, null, 2));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
