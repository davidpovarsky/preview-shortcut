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
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'details-dialog-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-details-dialog-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-details-dialog-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'details-dialog-test-host', configureServer(server) {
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
            tabs: [...modal.querySelectorAll('.tab')].map(node => ({id: node.id, text: node.textContent, active: node.classList.contains('tab-active')})),
            tabLinks: [...modal.querySelectorAll('.tab-link')].map(node => ({text: node.textContent, href: node.getAttribute('href'), active: node.classList.contains('button-active')}))} : null,
        layout: {preview: root.getBoundingClientRect().toJSON(), icon: root.querySelector('.shortcut-icon')?.getBoundingClientRect().toJSON(),
            scrollWidth: document.documentElement.scrollWidth, viewportWidth: document.documentElement.clientWidth},
        submissions: window.submitCount, catalogPreserved: JSON.stringify(window.detailsCatalog) === window.detailsCatalogBefore,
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
const assertDialog = (state, data, expanded) => {
    assertDocument(state, data); assert.equal(state.modal.visible, expanded); assert.equal(state.modal.display, expanded ? 'flex' : 'none');
    assert.equal(state.open.tag, 'BUTTON'); assert.equal(state.open.type, 'button'); assert.equal(state.open.tabIndex, 0);
    assert.equal(state.open.expanded, String(expanded)); assert.equal(state.open.label, 'View Shortcut Details'); assert.equal(state.open.hasPopup, 'dialog');
    assert.equal(state.close.tag, 'BUTTON'); assert.equal(state.close.type, 'button'); assert.equal(state.close.tabIndex, 0);
    assert.equal(state.close.label, 'Close Shortcut Details'); assert.equal(state.modal.role, 'dialog'); assert.equal(state.modal.label, 'Shortcut Details');
};
const cases = [
    ['details-dialog/first-pointer-open-close-reopen', async (page, test) => {
        const data = workflow('Pointer שלום 😀'); test.documents = {a: data}; await create(page, data); await page.evaluate(() => document.fonts.ready);
        test.initial = await snapshot(page); assertDocument(test.initial, data); assert.equal(test.initial.modal.visible, false);
        const {frame} = test.initial.open, {preview, icon, scrollWidth, viewportWidth} = test.initial.layout;
        assert.equal(frame.width, 44); assert.equal(frame.height, 44);
        assert.ok(frame.left >= preview.left && frame.right <= preview.right && frame.top >= preview.top);
        assert.ok(frame.right <= icon.left || frame.left >= icon.right || frame.bottom <= icon.top || frame.top >= icon.bottom);
        assert.ok(scrollWidth <= viewportWidth);
        const initialPNG = await page.screenshot({path: resolve(output, 'initial.png'), fullPage: true, caret: 'initial'}); result.initialScreenshotSHA256 = sha(initialPNG);
        await opener(page).click(); test.opened = await snapshot(page);
        const openedPNG = await page.screenshot({path: resolve(output, 'after-first-open.png'), fullPage: true, caret: 'initial'}); result.openedScreenshotSHA256 = sha(openedPNG);
        assertDialog(test.opened, data, true); assert.equal(test.opened.close.focused, true);
        assert.equal(test.opened.close.frame.width, 28); assert.equal(test.opened.close.frame.height, 28);
        assert.equal(test.opened.modal.metadataHTML, test.initial.modal.metadataHTML);
        await closer(page).click(); test.closed = await snapshot(page); assertDialog(test.closed, data, false); assert.equal(test.closed.open.focused, true);
        await opener(page).click(); test.reopened = await snapshot(page); assertDialog(test.reopened, data, true);
    }],
    ...['Enter', 'Space'].map(key => ['details-dialog/native-keyboard-' + key.toLowerCase(), async (page, test) => {
        const data = workflow('Keyboard ' + key); test.documents = {a: data}; await create(page, data);
        test.initial = await snapshot(page); assertDocument(test.initial, data);
        await page.keyboard.press('Tab'); test.focused = await snapshot(page); assert.equal(test.focused.open.focused, true);
        assert.equal(await page.getByRole('button', {name: 'View Shortcut Details', exact: true}).count(), 1);
        await page.keyboard.press(key === 'Space' ? ' ' : key); test.opened = await snapshot(page); assertDialog(test.opened, data, true); assert.equal(test.opened.close.focused, true);
        assert.equal(await page.getByRole('button', {name: 'Close Shortcut Details', exact: true}).count(), 1);
        await page.keyboard.press(key === 'Space' ? ' ' : key); test.closed = await snapshot(page); assertDialog(test.closed, data, false); assert.equal(test.closed.open.focused, true);
    }]),
    ['details-dialog/independent-preview-ownership', async (page, test) => {
        const a = workflow('Preview A'), b = workflow('Preview B שלום', 100); test.documents = {a, b}; await create(page, a); await create(page, b, 'b');
        test.initial = await snapshot(page); test.bInitial = await snapshot(page, 'b'); assertDocument(test.initial, a); assertDocument(test.bInitial, b);
        await opener(page, 'b').click(); test.aClosed = await snapshot(page); test.bOpened = await snapshot(page, 'b');
        assert.equal(test.aClosed.modal.visible, false); assert.equal(test.bOpened.modal.visible, true);
        assertDialog(test.aClosed, a, false); assertDialog(test.bOpened, b, true); assert.equal(test.bOpened.close.focused, true);
        assert.equal(test.bOpened.modal.metadataHTML, test.bInitial.modal.metadataHTML);
        await closer(page, 'b').click(); test.bClosed = await snapshot(page, 'b'); assertDialog(test.bClosed, b, false); assert.equal(test.bClosed.open.focused, true);
        await opener(page).click(); test.aOpened = await snapshot(page); test.bStillClosed = await snapshot(page, 'b');
        assertDialog(test.aOpened, a, true); assertDialog(test.bStillClosed, b, false);
        await closer(page).click(); test.aFinal = await snapshot(page); assertDialog(test.aFinal, a, false); assert.equal(test.aFinal.open.focused, true);
    }],
    ['details-dialog/local-escape-and-focus-return', async (page, test) => {
        const data = workflow('Escape focus'); test.documents = {a: data}; await create(page, data);
        test.initial = await snapshot(page); assertDocument(test.initial, data);
        await opener(page).click(); test.opened = await snapshot(page); assertDialog(test.opened, data, true); assert.equal(test.opened.close.focused, true);
        await page.keyboard.press('Escape'); test.closed = await snapshot(page); assertDialog(test.closed, data, false); assert.equal(test.closed.open.focused, true);
        await page.keyboard.press('Escape'); test.outsideEscape = await snapshot(page); assertDialog(test.outsideEscape, data, false); assert.equal(test.outsideEscape.open.focused, true);
    }],
    ['details-dialog/reload-uses-new-document-controls', async (page, test) => {
        const old = workflow('Old document'), data = workflow('Reloaded e\u0301 😀', 200); test.documents = {old, a: data}; await create(page, old);
        test.initial = await snapshot(page); assertDocument(test.initial, old); await opener(page).click();
        test.reload = await page.evaluate(data => {
            const open = document.querySelector('#preview-a .sp-open-details'), modal = document.querySelector('#preview-a .sp-modal'), before = JSON.stringify(data);
            const returned = window.previews.a.load(data); return {oldOpenConnected: open.isConnected, oldModalConnected: modal.isConnected, sourcePreserved: JSON.stringify(data) === before, returnType: typeof returned};
        }, data);
        assert.deepEqual(test.reload, {oldOpenConnected: false, oldModalConnected: false, sourcePreserved: true, returnType: 'undefined'});
        test.reloaded = await snapshot(page); assertDialog(test.reloaded, data, false);
        await opener(page).click(); test.opened = await snapshot(page); assertDialog(test.opened, data, true); assert.equal(test.opened.close.focused, true);
        assert.ok(test.opened.modal.tabs.find(tab => tab.id === 'tab-setup').text.includes('Question: ' + data.WFWorkflowName));
    }],
    ['details-dialog/original-setup-tabs-remain-usable', async (page, test) => {
        const data = workflow('Tabs שלום'); test.documents = {a: data}; await create(page, data);
        test.initial = await snapshot(page); assertDocument(test.initial, data); await opener(page).click(); test.opened = await snapshot(page); assertDialog(test.opened, data, true);
        await page.locator('#preview-a .sp-modal .tab-link').filter({hasText: /^Setup$/}).click(); test.setup = await snapshot(page); assertDialog(test.setup, data, true);
        assert.equal(test.setup.modal.tabs.find(tab => tab.id === 'tab-setup').active, true);
        assert.equal(test.setup.modal.tabs.find(tab => tab.id === 'tab-details').active, false);
        assert.ok(test.setup.modal.tabs.find(tab => tab.id === 'tab-setup').text.includes('original e\u0301 😀 <b>literal</b>'));
        await page.locator('#preview-a .sp-modal .tab-link').filter({hasText: /^Details$/}).click(); test.details = await snapshot(page); assertDialog(test.details, data, true);
        assert.equal(test.details.modal.tabs.find(tab => tab.id === 'tab-details').active, true);
        assert.equal(test.details.modal.tabs.find(tab => tab.id === 'tab-setup').active, false);
        await closer(page).click(); test.closed = await snapshot(page); assertDialog(test.closed, data, false);
    }],
    ['details-dialog/metadata-disabled-and-empty-control', async (page, test) => {
        const disabled = workflow('Details disabled'), empty = {WFWorkflowName: 'Empty document', WFWorkflowActions: [], WFWorkflowImportQuestions: []};
        test.documents = {a: disabled, b: empty}; await create(page, disabled, 'a', false); test.initial = await snapshot(page); assertDocument(test.initial, disabled);
        assert.equal(test.initial.open, null); assert.equal(test.initial.close, null); assert.equal(test.initial.modal, null);
        await create(page, empty, 'b'); test.empty = await snapshot(page, 'b'); assertDocument(test.empty, empty);
        assert.equal(test.empty.modal.visible, false); assert.ok(test.empty.modal.tabs.find(tab => tab.id === 'tab-setup').text.includes('No import questions'));
        assert.deepEqual(test.empty.modal.tabLinks.map(link => ({text: link.text, href: link.href})), [{text: 'Details', href: '#tab-details'}, {text: 'Setup', href: '#tab-setup'}]);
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
                window.detailsCatalogBefore = JSON.stringify(window.detailsCatalog); window.previews = {}; window.submitCount = 0;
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
