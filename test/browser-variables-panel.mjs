import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Real pointer and keyboard input to the original renderer. The surrounding
// host positions independent previews and observes form submission; no product
// event handler, rendering method, focus operation or click is mocked.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'variables-panel-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-variables-panel-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-variables-panel-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'variables-panel-test-host', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url !== '/__panel_host') return next();
            response.writeHead(200, {'Content-Type': 'text/html'});
            response.end('<!doctype html><html><body><form id="host-form"><div id="preview-a" style="position:relative;min-height:300px"></div><div id="preview-b" style="position:relative;min-height:300px"></div></form></body></html>');
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});

const workflow = (name, variableName = 'משתנה 😀', offset = 0) => {
    const uuid = index => `00000000-0000-4000-8000-${String(offset + index).padStart(12, '0')}`;
    return {WFWorkflowName: name, WFWorkflowActions: [
        {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: uuid(1), WFTextActionText: 'synthetic source'}},
        {WFWorkflowActionIdentifier: 'is.workflow.actions.setvariable', WFWorkflowActionParameters: {UUID: uuid(2), WFVariableName: variableName,
            WFInput: {Value: {Type: 'ActionOutput', OutputName: 'Text', OutputUUID: uuid(1)}, WFSerializationType: 'WFTextTokenAttachment'}}},
        {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {UUID: uuid(3)}},
    ]};
};
const create = async (page, data, key = 'a', variables = true) => {
    const unchanged = await page.evaluate(({data, key, variables}) => {
        const before = JSON.stringify(data);
        window.previews[key] = new window.ShortcutPreview({selector: '#preview-' + key, data, header: true, meta: false, variables,
            framework7: window.previews.a?.framework7});
        return JSON.stringify(data) === before;
    }, {data, key, variables});
    assert.equal(unchanged, true);
};
const trigger = (page, key = 'a') => page.locator('#preview-' + key + ' .sp-show-variables');
const snapshot = (page, key = 'a') => page.evaluate(key => {
    const root = document.querySelector('#preview-' + key), button = root.querySelector('.sp-show-variables');
    const panel = root.querySelector('.sp-variables-container'), cards = [...root.querySelectorAll('[data-action-index]')];
    return {data: window.previews[key].data, title: root.querySelector('.sp-header-title')?.textContent,
        count: root.querySelector('.sp-header-action-count')?.textContent, cards: cards.length,
        indices: cards.map(card => card.getAttribute('data-action-index')), IDs: cards.map(card => card.id),
        titles: cards.map(card => card.querySelector('.sp-action-title').textContent), diagnostics: window.previews[key].diagnostics,
        trigger: button ? {tag: button.tagName, type: button.getAttribute('type'), expanded: button.getAttribute('aria-expanded'),
            tabIndex: button.tabIndex, focused: document.activeElement === button, accessibleName: button.getAttribute('aria-label'),
            frame: button.getBoundingClientRect().toJSON()} : null,
        layout: {preview: root.getBoundingClientRect().toJSON(), icon: root.querySelector('.shortcut-icon')?.getBoundingClientRect().toJSON(),
            scrollWidth: document.documentElement.scrollWidth, viewportWidth: document.documentElement.clientWidth},
        panel: panel ? {display: getComputedStyle(panel).display,
            visible: getComputedStyle(panel).display !== 'none' && panel.getBoundingClientRect().height > 0,
            names: [...panel.querySelectorAll('.sp-variable-value')].map(item => item.lastElementChild.textContent)} : null,
        submissions: window.submitCount, catalogPreserved: JSON.stringify(window.panelCatalog) === window.panelCatalogBefore};
}, key);
const assertDocument = (state, data) => {
    assert.deepEqual(state.data, data); assert.equal(state.title, data.WFWorkflowName);
    assert.equal(state.cards, data.WFWorkflowActions.length); assert.equal(state.count, `${data.WFWorkflowActions.length} actions`);
    assert.deepEqual(state.indices, data.WFWorkflowActions.map((_, index) => String(index)));
    assert.deepEqual(state.IDs, data.WFWorkflowActions.map(action => 'action-' + action.WFWorkflowActionParameters.UUID));
    if (data.WFWorkflowActions.length) assert.equal(state.titles.at(-1), 'Nothing');
    assert.deepEqual(state.diagnostics, []); assert.equal(state.submissions, 0); assert.equal(state.catalogPreserved, true);
};
const assertPanel = (state, data, expanded) => {
    assertDocument(state, data);
    assert.equal(state.panel.visible, expanded, 'The selected preview must open or close on the first activation');
    assert.equal(state.panel.display, expanded ? 'flex' : 'none');
    assert.equal(state.trigger.tag, 'BUTTON'); assert.equal(state.trigger.type, 'button');
    assert.equal(state.trigger.expanded, String(expanded)); assert.equal(state.trigger.tabIndex, 0);
    assert.equal(state.trigger.accessibleName, 'View Shortcut Variables');
    assert.deepEqual(state.panel.names, [data.WFWorkflowActions[1].WFWorkflowActionParameters.WFVariableName]);
};
const cases = [
    ['variables-panel/first-click-and-repeated-toggle', async (page, test) => {
        const data = workflow('Pointer control'); await create(page, data);
        await page.evaluate(() => document.fonts.ready);
        test.initial = await snapshot(page); assertDocument(test.initial, data); assert.equal(test.initial.panel.visible, false);
        const screenshot = await page.screenshot({path: resolve(output, 'initial.png'), fullPage: true});
        result.initialScreenshotSHA256 = sha(screenshot);
        const {frame} = test.initial.trigger, {preview, icon, scrollWidth, viewportWidth} = test.initial.layout;
        assert.ok(frame.width > 0 && frame.height > 0 && frame.left >= preview.left && frame.right <= preview.right,
            'The disclosure button must stay within its preview');
        assert.ok(frame.right <= icon.left || frame.left >= icon.right || frame.bottom <= icon.top || frame.top >= icon.bottom,
            'The disclosure button must not cover the workflow icon');
        assert.ok(scrollWidth <= viewportWidth, 'The disclosure button must not create horizontal overflow');
        await trigger(page).click(); test.open = await snapshot(page); assertPanel(test.open, data, true);
        const openScreenshot = await page.screenshot({path: resolve(output, 'open.png'), fullPage: true});
        result.openScreenshotSHA256 = sha(openScreenshot);
        await trigger(page).click(); test.closed = await snapshot(page); assertPanel(test.closed, data, false);
        await trigger(page).click(); test.reopened = await snapshot(page); assertPanel(test.reopened, data, true);
    }],
    ...['Enter', 'Space'].map(key => ['variables-panel/keyboard-' + key.toLowerCase(), async (page, test) => {
        const data = workflow('Keyboard ' + key); await create(page, data);
        await page.keyboard.press('Tab'); test.focused = await snapshot(page);
        assert.equal(test.focused.trigger.focused, true, 'Actual Tab must reach the native disclosure button');
        assert.equal(await page.getByRole('button', {name: 'View Shortcut Variables', exact: true}).count(), 1);
        await page.keyboard.press(key === 'Space' ? ' ' : key); test.open = await snapshot(page); assertPanel(test.open, data, true);
        assert.equal(test.open.trigger.focused, true);
        await page.keyboard.press(key === 'Space' ? ' ' : key); test.closed = await snapshot(page); assertPanel(test.closed, data, false);
        assert.equal(test.closed.trigger.focused, true);
    }]),
    ['variables-panel/independent-previews', async (page, test) => {
        const a = workflow('Preview A'), b = workflow('Preview B', 'משתנה שני', 100);
        await create(page, a); await create(page, b, 'b');
        await trigger(page, 'b').click(); test.aBefore = await snapshot(page); test.bOpen = await snapshot(page, 'b');
        assertPanel(test.bOpen, b, true); assertPanel(test.aBefore, a, false);
        await trigger(page).click(); test.aOpen = await snapshot(page); test.bStillOpen = await snapshot(page, 'b');
        assertPanel(test.aOpen, a, true); assertPanel(test.bStillOpen, b, true);
        await trigger(page, 'b').click(); test.aStillOpen = await snapshot(page); test.bClosed = await snapshot(page, 'b');
        assertPanel(test.aStillOpen, a, true); assertPanel(test.bClosed, b, false);
    }],
    ['variables-panel/reload-binds-new-controls', async (page, test) => {
        await create(page, workflow('Old document'));
        const data = workflow('Reloaded document', 'חדש e\u0301 😀', 200);
        test.reload = await page.evaluate(data => {
            const old = document.querySelector('#preview-a .sp-show-variables'), before = JSON.stringify(data);
            const returned = window.previews.a.load(data);
            return {oldStillConnected: old.isConnected, inputPreserved: JSON.stringify(data) === before, returnType: typeof returned};
        }, data);
        assert.deepEqual(test.reload, {oldStillConnected: false, inputPreserved: true, returnType: 'undefined'});
        test.closed = await snapshot(page); assertDocument(test.closed, data); assert.equal(test.closed.panel.visible, false);
        await trigger(page).click(); test.open = await snapshot(page); assertPanel(test.open, data, true);
    }],
    ['variables-panel/disabled-and-empty-controls', async (page, test) => {
        const data = workflow('Variables disabled'); await create(page, data, 'a', false);
        test.disabled = await snapshot(page); assertDocument(test.disabled, data);
        assert.equal(test.disabled.trigger, null); assert.equal(test.disabled.panel, null);
        const empty = {WFWorkflowName: 'Empty document', WFWorkflowActions: []}; await create(page, empty, 'b', true);
        test.empty = await snapshot(page, 'b'); assertDocument(test.empty, empty);
        assert.equal(test.empty.trigger, null); assert.equal(test.empty.panel, null);
    }],
];
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath}); result.browserVersion = browser.version();
    for (const [id, run] of cases) {
        const test = {id, status: 'INCOMPLETE', pageErrors: []};
        const page = await browser.newPage({viewport: {width: 1000, height: 800}}); page.setDefaultTimeout(5000);
        page.on('pageerror', error => {test.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__panel_host`);
            await page.evaluate(async () => {
                window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                window.panelCatalog = (await import('/src/actions.ts')).actions;
                window.panelCatalogBefore = JSON.stringify(window.panelCatalog); window.previews = {}; window.submitCount = 0;
                document.querySelector('#host-form').addEventListener('submit', event => {window.submitCount++; event.preventDefault();});
            });
            await run(page, test); assert.deepEqual(test.pageErrors, []); test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = error.stack;}
        finally {await page.close();}
        result.cases.push(test);
    }
    result.status = result.cases.length === 6 && new Set(result.cases.map(test => test.id)).size === 6 && result.cases.every(test => test.status === 'PASS') && !result.pageErrors.length ? 'PASS_ACTUAL_POINTER_KEYBOARD_AND_RENDERER' : 'FAIL';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = error.stack;}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = hashes(); result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourceBytesPreserved) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedAt = new Date().toISOString(); await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, browser: result.browserVersion, sourceBytesPreserved: result.sourceBytesPreserved,
        cases: result.cases.map(test => ({id: test.id, status: test.status, error: test.error}))}, null, 2));
    if (result.status !== 'PASS_ACTUAL_POINTER_KEYBOARD_AND_RENDERER') process.exitCode = 1;
}
