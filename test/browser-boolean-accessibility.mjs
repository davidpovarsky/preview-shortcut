import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {browserTestHost} from './helpers/browser-test-host.mjs';

// Real browser accessibility tree on the original preview, using synthetic
// compiler-shaped Boolean values. This is not a screen-reader or native test.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'boolean-browser-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-boolean-accessibility-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], status: 'INCOMPLETE'};
const text = string => ({WFSerializationType: 'WFTextTokenString', Value: {string}});
const bool = Value => ({WFSerializationType: 'WFNumberSubstitutableState', Value});
const row = (WFItemType, WFValue) => ({WFItemType, WFValue});
const keyed = (name, type, value) => ({WFKey: text(name), ...row(type, value)});
const dictionary = items => ({WFSerializationType: 'WFDictionaryFieldValue', Value: {WFDictionaryFieldValueItems: items}});
const array = Value => ({WFSerializationType: 'WFArrayParameterState', Value});
const list = items => ({WFWorkflowActionIdentifier: 'is.workflow.actions.list', WFWorkflowActionParameters: {WFItems: items}});
const dict = items => ({WFWorkflowActionIdentifier: 'is.workflow.actions.dictionary', WFWorkflowActionParameters: {WFItems: dictionary(items)}});
const producerUUID = '00000000-0000-4000-8000-000000000001';
const actionUUID = '00000000-0000-4000-8000-000000000002';
const fixtures = [
    {id: 'boolean-accessibility/dictionary-true-false', action: dict([keyed('enabled', 4, bool(true)), keyed('disabled', 4, bool(false))]), states: [true, false], screenshot: true},
    {id: 'boolean-accessibility/list-true-false', action: list([row(4, bool(true)), row(4, bool(false))]), states: [true, false]},
    {id: 'boolean-accessibility/nested-values', action: list([row(1, dictionary([keyed('nested', 4, bool(false))])), row(2, array([row(4, bool(true))]))]), states: [false, true], expand: true},
    {id: 'boolean-accessibility/reload-replaces-state', action: list([row(4, bool(true)), row(4, bool(false))]), reload: list([row(4, bool(false)), row(4, bool(true))]), states: [false, true]},
    {id: 'boolean-accessibility/nonboolean-values-remain-text', action: list([row(0, text('True')), row(0, text('False')), row(3, text('0')), row(0, text(''))]), states: [], textValues: ['True', 'False', '0', '']},
];
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-boolean-browser-'));
const server = await createServer({plugins: [browserTestHost()],root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}}, server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
let browser;
try {
    await server.listen();
    browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    const page = await browser.newPage({viewport: {width: 1000, height: 900}});
    page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
    await page.setContent('<!doctype html><html><body><div id="shortcut-preview"></div></body></html>');
    await page.evaluate(async () => {
        const {ShortcutPreview} = await import('/src/main.ts');
        window.booleanCatalog = (await import('/src/actions.ts')).actions;
        window.booleanCatalogBefore = JSON.stringify(window.booleanCatalog);
        window.booleanPreview = new ShortcutPreview({selector: '#shortcut-preview', data: {WFWorkflowActions: []}, header: true, meta: false, variables: false});
    });
    for (const fixture of fixtures) {
        const actions = action => [
            {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: producerUUID, WFTextActionText: 'producer'}},
            {...action, WFWorkflowActionParameters: {...action.WFWorkflowActionParameters, UUID: actionUUID}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {}},
        ];
        const test = {id: fixture.id, status: 'INCOMPLETE', fixture};
        const render = async action => page.evaluate(actions => {
            window.booleanInput = {WFWorkflowActions: actions};
            window.booleanInputBefore = JSON.stringify(window.booleanInput);
            window.booleanPreview.load(window.booleanInput);
        }, actions(action));
        try {
            await render(fixture.action);
            if (fixture.reload) {
                test.beforeReload = await page.locator('[data-action-index="1"] input[type="checkbox"]').evaluateAll(inputs => inputs.map(input => input.checked));
                assert.deepEqual(test.beforeReload, [true, false]);
                await render(fixture.reload);
            }
            const card = page.locator('[data-action-index="1"]');
            if (fixture.expand) for (const toggle of await card.locator('.treeview-toggle').all()) await toggle.click({timeout: 3000});
            test.actual = await page.evaluate(() => {
                const cards = [...document.querySelectorAll('#shortcut-preview .card')];
                return {sourcePreserved: JSON.stringify(window.booleanInput) === window.booleanInputBefore && JSON.stringify(window.booleanPreview.data) === window.booleanInputBefore,
                    catalogPreserved: JSON.stringify(window.booleanCatalog) === window.booleanCatalogBefore,
                    count: document.querySelector('.sp-header-action-count').textContent, cards: cards.length,
                    indices: cards.map(card => card.getAttribute('data-action-index')), IDs: cards.map(card => card.id),
                    lastTitle: cards[2].querySelector('.sp-action-title').textContent, diagnostics: window.booleanPreview.diagnostics,
                    states: [...cards[1].querySelectorAll('input[type="checkbox"]')].map(input => input.checked),
                    textValues: [...cards[1].querySelectorAll('.sp-action-list-content > ul > li')].map(item => item.textContent)};
            });
            test.accessibleValues = [];
            test.keyboard = [];
            for (const toggle of await card.locator('.toggle').all()) {
                test.accessibleValues.push(await toggle.locator('..').ariaSnapshot());
                const input = toggle.locator('input');
                const before = await input.isChecked();
                await input.focus();
                const focused = await input.evaluate(node => node === document.activeElement);
                await page.keyboard.press('Space');
                test.keyboard.push({before, focused, after: await input.isChecked()});
            }
            test.cardAccessibility = await card.ariaSnapshot();
            if (fixture.screenshot) {
                const name = fixture.id.split('/')[1] + '.png';
                await page.screenshot({path: resolve(output, name), fullPage: true});
                test.screenshot = {path: name, sha256: sha(readFileSync(resolve(output, name)))};
            }
            assert.equal(test.actual.sourcePreserved, true); assert.equal(test.actual.catalogPreserved, true);
            assert.equal(test.actual.cards, 3); assert.equal(test.actual.count, '3 actions');
            assert.deepEqual(test.actual.indices, ['0', '1', '2']); assert.deepEqual(test.actual.IDs, [`action-${producerUUID}`, `action-${actionUUID}`, '']);
            assert.equal(test.actual.lastTitle, 'Nothing'); assert.deepEqual(test.actual.diagnostics, []);
            assert.deepEqual(test.actual.states, fixture.states);
            for (const check of test.keyboard) {assert.equal(check.focused, false); assert.equal(check.before, check.after);}
            if (fixture.textValues) assert.deepEqual(test.actual.textValues, fixture.textValues);
            assert.deepEqual(test.accessibleValues, fixture.states.map(state => `- img "${state ? 'True' : 'False'}"`), 'Every visible Boolean must expose its actual value in the accessibility tree');
            test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = error.stack;}
        result.cases.push(test);
    }
    result.status = result.cases.length === fixtures.length && result.cases.every(test => test.status === 'PASS') && result.pageErrors.length === 0 ? 'PASS_ACTUAL_RENDERER' : 'FAIL';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = error.stack;}
finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = hashes(); result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourceBytesPreserved) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedAt = new Date().toISOString();
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, browser: result.browserVersion, sourceBytesPreserved: result.sourceBytesPreserved, cases: result.cases.map(test => ({id: test.id, status: test.status, error: test.error}))}, null, 2));
    if (result.status !== 'PASS_ACTUAL_RENDERER') process.exitCode = 1;
}
