import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Actual pointer and keyboard input to the original renderer. Two ordinary
// host columns keep both preview triggers in view without forced clicks.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'details-tabs-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-details-tabs-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-details-tabs-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'details-tabs-test-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__details_host') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><form id="host-form" style="display:grid;grid-template-columns:1fr 1fr;align-items:start"><div id="preview-a" style="position:relative;min-height:300px;min-width:0"></div><div id="preview-b" style="position:relative;min-height:300px;min-width:0"></div><button type="button" id="after-previews">After previews</button></form></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
const workflow = (name, offset = 0) => {
    const uuid = n => `00000000-0000-4000-8000-${String(offset + n).padStart(12, '0')}`;
    return {WFWorkflowName: name, WFWorkflowTypes: ['ActionExtension'],
        WFWorkflowImportQuestions: [{ActionIndex: 0, Text: 'Question: ' + name, DefaultValue: 'original e\u0301 😀 <b>literal</b>'}],
        WFWorkflowActions: [
            {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid(1), WFTextActionText: 'synthetic source'}},
            {WFWorkflowActionIdentifier: 'example.synthetic.details-opaque', WFWorkflowActionParameters: {UUID: uuid(2), Payload: {Opaque: 'keep every field'}}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(3)}},
        ]};
};
const create = async (page, data, key = 'a', meta = true) => {
    const preserved = await page.evaluate(({data, key, meta}) => {
        const before = JSON.stringify(data);
        window.previews[key] = new window.ShortcutPreview({selector: '#preview-' + key, data, header: true, meta, variables: false,
            framework7: window.previews.a?.framework7});
        return JSON.stringify(data) === before;
    }, {data, key, meta});
    assert.equal(preserved, true);
};
const opener = (page, key = 'a') => page.locator('#preview-' + key + ' .sp-open-details');
const closer = (page, key = 'a') => page.locator('#preview-' + key + ' .sp-modal-content > div:first-child > div:first-child > .link');
const snapshot = (page, key = 'a') => page.evaluate(key => {
    const root = document.querySelector('#preview-' + key), open = root.querySelector('.sp-open-details');
    const modal = root.querySelector('.sp-modal'), close = modal?.querySelector('.sp-modal-content > div:first-child > div:first-child > .link');
    const describe = node => node ? {tag: node.tagName, type: node.getAttribute('type'), expanded: node.getAttribute('aria-expanded'),
        tabIndex: node.tabIndex, focused: document.activeElement === node, label: node.getAttribute('aria-label'),
        hasPopup: node.getAttribute('aria-haspopup'), frame: node.getBoundingClientRect().toJSON()} : null;
    const cards = [...root.querySelectorAll('[data-action-index]')];
    return {data: window.previews[key].data, title: root.querySelector('.sp-header-title')?.textContent,
        count: root.querySelector('.sp-header-action-count')?.textContent, cards: cards.length,
        indices: cards.map(card => card.getAttribute('data-action-index')), IDs: cards.map(card => card.id),
        titles: cards.map(card => card.querySelector('.sp-action-title').textContent),
        raw: [...root.querySelectorAll('.card .sp-raw-value')].map(node => node.textContent),
        diagnostics: window.previews[key].diagnostics, open: describe(open), close: describe(close),
        modal: modal ? {display: getComputedStyle(modal).display, visible: getComputedStyle(modal).display !== 'none' && modal.getBoundingClientRect().height > 0,
            role: modal.getAttribute('role'), label: modal.getAttribute('aria-label'), metadataHTML: modal.querySelector('.tabs').innerHTML,
            tabs: [...modal.querySelectorAll('.tab')].map(node => ({id: node.id, text: node.textContent, active: node.classList.contains('tab-active'), display: getComputedStyle(node).display, html: node.innerHTML})),
            tabLinks: [...modal.querySelectorAll('.tab-link')].map(node => ({text: node.textContent, href: node.getAttribute('href'), tag: node.tagName, tabIndex: node.tabIndex, focused: document.activeElement === node, active: node.classList.contains('button-active'), frameworkActive: node.classList.contains('tab-link-active')}))} : null,
        layout: {preview: root.getBoundingClientRect().toJSON(), icon: root.querySelector('.shortcut-icon')?.getBoundingClientRect().toJSON(),
            scrollWidth: document.documentElement.scrollWidth, viewportWidth: document.documentElement.clientWidth},
        tabEvents: [...window.tabEvents], targetCounts: modal ? [...modal.querySelectorAll('.tab')].map(node => [...document.querySelectorAll('[id]')].filter(other => other.id === node.id).length) : [], submissions: window.submitCount, catalogPreserved: JSON.stringify(window.detailsCatalog) === window.detailsCatalogBefore,
        authoredHTMLInterpreted: root.querySelectorAll('.tabs b, .tabs script').length};
}, key);
const assertDocument = (state, data) => {
    assert.deepEqual(state.data, data); assert.equal(state.title, data.WFWorkflowName);
    assert.equal(state.cards, data.WFWorkflowActions.length); assert.equal(state.count, `${data.WFWorkflowActions.length} actions`);
    assert.deepEqual(state.indices, data.WFWorkflowActions.map((_, i) => String(i)));
    assert.deepEqual(state.IDs, data.WFWorkflowActions.map(action => 'action-' + action.WFWorkflowActionParameters.UUID));
    if (data.WFWorkflowActions.length) {
        assert.equal(state.titles.at(-1), 'Nothing');
        assert.equal(state.titles[1], 'example.synthetic.details-opaque');
        assert.deepEqual(state.raw.map(value => JSON.parse(value)), [{Opaque: 'keep every field'}]);
    }
    assert.deepEqual(state.diagnostics, []); assert.equal(state.submissions, 0); assert.equal(state.catalogPreserved, true);
    assert.equal(state.authoredHTMLInterpreted, 0);
};
// The links and tab transitions remain native Framework7. Tests activate them
// with real pointer or Tab/Enter input; no class mutation or app.tab.show stub.
const tabLink = (page, key, name) => page.locator('#preview-' + key + ' .sp-modal .tab-link').filter({hasText: new RegExp('^' + name + '$')});
const clearEvents = page => page.evaluate(() => {window.tabEvents = [];});
const assertTabs = (state, data, name, interacted = false) => {
    assertDocument(state, data);
    assert.equal(state.modal.tabs.length, 2);
    assert.deepEqual(state.modal.tabLinks.map(link => link.text), ['Details', 'Setup']);
    assert.deepEqual(state.targetCounts, [1, 1]);
    state.modal.tabs.forEach((tab, index) => {
        const expected = ['Details', 'Setup'][index] === name, link = state.modal.tabLinks[index];
        assert.equal(link.href, '#' + tab.id); assert.equal(link.tag, 'A'); assert.equal(link.tabIndex, 0);
        assert.equal(tab.active, expected); assert.equal(tab.display, expected ? 'block' : 'none'); assert.equal(link.active, expected);
        if (interacted) assert.equal(link.frameworkActive, expected);
    });
};
const assertContent = (before, after) => {
    assert.deepEqual(after.modal.tabs.map(tab => ({id: tab.id, html: tab.html})), before.modal.tabs.map(tab => ({id: tab.id, html: tab.html})));
};
const assertOnlyOwnerEvents = (state, key) => {
    assert.ok(state.tabEvents.some(event => event.type === 'tab:show'));
    assert.ok(state.tabEvents.some(event => event.type === 'tab:hide'));
    assert.ok(state.tabEvents.every(event => event.owner === 'preview-' + key));
};
const cases = [
    ['details-tabs/second-preview-pointer-leaves-closed-first-unchanged', async (page, test) => {
        const a = workflow('A unchanged שלום'), b = workflow('B setup e\u0301 😀', 100); test.documents = {a, b};
        await create(page, a); await create(page, b, 'b'); test.initial = {a: await snapshot(page), b: await snapshot(page, 'b')};
        assertDocument(test.initial.a, a); assertDocument(test.initial.b, b); await page.evaluate(() => document.fonts.ready);
        result.initialScreenshotSHA256 = sha(await page.screenshot({path: resolve(output, 'initial.png'), fullPage: true, caret: 'initial'}));
        await opener(page, 'b').click(); await clearEvents(page); await tabLink(page, 'b', 'Setup').click();
        test.after = {a: await snapshot(page), b: await snapshot(page, 'b')};
        result.selectedScreenshotSHA256 = sha(await page.screenshot({path: resolve(output, 'selected-preview-b.png'), fullPage: true, caret: 'initial'}));
        assert.equal(test.after.a.modal.visible, false); assert.equal(test.after.b.modal.visible, true);
        assertTabs(test.after.a, a, 'Details'); assertTabs(test.after.b, b, 'Setup', true);
        assertContent(test.initial.a, test.after.a); assertContent(test.initial.b, test.after.b); assertOnlyOwnerEvents(test.after.b, 'b');
    }],
    ['details-tabs/alternating-dialogs-retain-independent-selection', async (page, test) => {
        const a = workflow('A open'), b = workflow('B open', 100); test.documents = {a, b}; await create(page, a); await create(page, b, 'b');
        test.initial = {a: await snapshot(page), b: await snapshot(page, 'b')};
        await opener(page).click(); await tabLink(page, 'a', 'Setup').click(); await closer(page).click(); test.afterA = {a: await snapshot(page), b: await snapshot(page, 'b')};
        await opener(page, 'b').click(); await clearEvents(page); await tabLink(page, 'b', 'Setup').click(); await tabLink(page, 'b', 'Details').click();
        await closer(page, 'b').click(); await opener(page).click();
        test.after = {a: await snapshot(page), b: await snapshot(page, 'b')};
        assertTabs(test.after.a, a, 'Setup', true); assertTabs(test.after.b, b, 'Details', true);
        assert.equal(test.after.a.modal.visible, true); assert.equal(test.after.b.modal.visible, false);
        assertContent(test.initial.a, test.after.a); assertContent(test.initial.b, test.after.b); assertOnlyOwnerEvents(test.after.b, 'b');
    }],
    ['details-tabs/native-tab-enter-routes-only-focused-preview', async (page, test) => {
        const a = workflow('Keyboard A'), b = workflow('Keyboard B', 100); test.documents = {a, b}; await create(page, a); await create(page, b, 'b');
        test.initial = {a: await snapshot(page), b: await snapshot(page, 'b')}; await opener(page, 'b').click();
        await page.keyboard.press('Tab'); test.firstFocus = await snapshot(page, 'b');
        await page.keyboard.press('Tab'); test.secondFocus = await snapshot(page, 'b');
        await clearEvents(page); await page.keyboard.press('Enter'); test.after = {a: await snapshot(page), b: await snapshot(page, 'b')};
        assert.equal(test.firstFocus.modal.tabLinks[0].focused, true); assert.equal(test.secondFocus.modal.tabLinks[1].focused, true);
        assertTabs(test.after.a, a, 'Details'); assertTabs(test.after.b, b, 'Setup', true);
        assertContent(test.initial.a, test.after.a); assertContent(test.initial.b, test.after.b); assertOnlyOwnerEvents(test.after.b, 'b');
    }],
    ['details-tabs/reload-links-target-current-document-only', async (page, test) => {
        const a = workflow('Persistent A'), old = workflow('Old B', 100), b = workflow('New B שלום e\u0301 😀', 200); test.documents = {a, old, b};
        await create(page, a); await create(page, old, 'b'); await opener(page).click(); await tabLink(page, 'a', 'Setup').click(); await closer(page).click();
        test.reload = await page.evaluate(data => {const old = [...document.querySelectorAll('#preview-b .tab, #preview-b .tab-link')], before = JSON.stringify(data); window.previews.b.load(data); return {allOldDetached: old.every(node => !node.isConnected), sourcePreserved: before === JSON.stringify(data)};}, b);
        test.reloaded = {a: await snapshot(page), b: await snapshot(page, 'b')};
        await opener(page, 'b').click(); await clearEvents(page); await tabLink(page, 'b', 'Setup').click(); await tabLink(page, 'b', 'Details').click();
        test.after = {a: await snapshot(page), b: await snapshot(page, 'b')};
        assert.deepEqual(test.reload, {allOldDetached: true, sourcePreserved: true});
        assertTabs(test.after.a, a, 'Setup', true); assertTabs(test.after.b, b, 'Details', true); assertOnlyOwnerEvents(test.after.b, 'b');
        assertContent(test.reloaded.a, test.after.a); assertContent(test.reloaded.b, test.after.b);
        assert.ok(test.after.b.modal.tabs[1].text.includes('Question: ' + b.WFWorkflowName)); assert.ok(!test.after.b.modal.tabs[1].text.includes(old.WFWorkflowName));
    }],
    ['details-tabs/existing-host-identifiers-remain-untouched', async (page, test) => {
        await page.evaluate(() => {const host = document.createElement('div'); host.id = 'foreign-tabs'; host.innerHTML = '<div class="tabs"><div class="tab tab-active" id="tab-details">Foreign Details</div><div class="tab" id="tab-setup">Foreign Setup</div></div><span id="tab-details-1">Collision one</span><span id="tab-setup-2">Collision two</span>'; document.body.append(host);});
        const data = workflow('Host collisions <b>literal</b>'); test.documents = {a: data}; await create(page, data); test.initial = await snapshot(page);
        test.foreignBefore = await page.locator('#foreign-tabs').innerHTML(); await opener(page).click(); await clearEvents(page); await tabLink(page, 'a', 'Setup').click();
        test.after = await snapshot(page); test.foreignAfter = await page.locator('#foreign-tabs').innerHTML();
        assertTabs(test.after, data, 'Setup', true); assertContent(test.initial, test.after); assertOnlyOwnerEvents(test.after, 'a');
        assert.equal(test.foreignAfter, test.foreignBefore); assert.deepEqual(test.after.modal.tabs.map(tab => tab.id), ['tab-details-3', 'tab-setup-3']);
    }],
    ['details-tabs/metadata-disabled-empty-single-preview-control', async (page, test) => {
        const a = workflow('Metadata disabled'), b = {WFWorkflowName: 'Empty original', WFWorkflowActions: [], WFWorkflowImportQuestions: []}; test.documents = {a, b};
        await create(page, a, 'a', false); await create(page, b, 'b'); test.initial = {a: await snapshot(page), b: await snapshot(page, 'b')};
        await opener(page, 'b').click(); await clearEvents(page); await tabLink(page, 'b', 'Setup').click(); test.setup = await snapshot(page, 'b');
        await tabLink(page, 'b', 'Details').click(); test.after = {a: await snapshot(page), b: await snapshot(page, 'b')};
        assertDocument(test.after.a, a); assert.equal(test.after.a.modal, null); assert.equal(test.after.a.open, null);
        assertTabs(test.setup, b, 'Setup', true); assertTabs(test.after.b, b, 'Details', true); assertContent(test.initial.b, test.after.b);
        assert.ok(test.setup.modal.tabs[1].text.includes('No import questions')); assert.deepEqual(test.after.b.modal.tabs.map(tab => tab.id), ['tab-details', 'tab-setup']);
        assertOnlyOwnerEvents(test.after.b, 'b');
    }],
];
const requestedCaseID = process.env.PREVIEW_ONLY;
const selectedCases = requestedCaseID ? cases.filter(([id]) => id === requestedCaseID) : cases;
result.declaredCaseIDs = cases.map(([id]) => id);
result.selectedCaseIDs = selectedCases.map(([id]) => id);
let browser;
try {
    assert.ok(!requestedCaseID || selectedCases.length === 1, 'PREVIEW_ONLY must select one declared case');
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath}); result.browserVersion = browser.version();
    for (const [id, run] of selectedCases) {
        const test = {id, status: 'INCOMPLETE', pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 900}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {test.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__details_host`);
            await page.evaluate(async () => {
                window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                window.detailsCatalog = (await import('/src/actions.ts')).actions;
                if (!window.detailsCatalog || !Object.keys(window.detailsCatalog).length) throw new Error('Original action registry missing');
                window.detailsCatalogBefore = JSON.stringify(window.detailsCatalog); window.previews = {}; window.submitCount = 0; window.tabEvents = [];
                for (const type of ['tab:show', 'tab:hide']) document.addEventListener(type, event => window.tabEvents.push({type, id: event.target.id, owner: event.target.closest('.sp-preview')?.id ?? null}), true);
                document.querySelector('#host-form').addEventListener('submit', event => {window.submitCount++; event.preventDefault();});
            });
            await run(page, test); assert.deepEqual(test.pageErrors, []); test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = error.stack;}
        finally {await page.close(); result.cases.push(test);}
    }
    result.status = result.cases.length === selectedCases.length && result.cases.every(test => test.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_RENDERER' : 'FAIL';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = error.stack;}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = hashes(); result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourceBytesPreserved) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedAt = new Date().toISOString(); await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, browser: result.browserVersion, sourceBytesPreserved: result.sourceBytesPreserved, cases: result.cases.map(test => ({id: test.id, status: test.status, error: test.error}))}, null, 2));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
