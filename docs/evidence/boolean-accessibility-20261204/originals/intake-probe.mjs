import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = '/workspace/scratch/829c3c5d0c51/preview-boolean-baseline-67096aab';
const output = '/workspace/scratch/829c3c5d0c51/preview-boolean-evidence';
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require('playwright');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
assert.equal(git('rev-parse', 'HEAD'), 'd95be6a4dbbf9674344e61aa4e1ed1eb86a967cb');
assert.equal(git('status', '--porcelain'), '');
const paths = git('ls-files', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-boolean-intake/1', startedAt: new Date().toISOString(), sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), inputsBefore: hashes(), cases: [], pageErrors: [], status: 'INCOMPLETE'};
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-boolean-intake-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}}, server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
let browser;
try {
    await server.listen();
    browser = await chromium.launch({headless: true, executablePath: '/tmp/chromium'});
    result.browserVersion = browser.version(); result.browserSHA256 = sha(readFileSync('/tmp/chromium'));
    const page = await browser.newPage();
    page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
    await page.setContent('<!doctype html><html><body><button id="before">Before preview</button><div id="shortcut-preview"></div><button id="after">After preview</button></body></html>');
    result.render = await page.evaluate(async () => {
        const {ShortcutPreview} = await import('/src/main.ts');
        const text = string => ({WFSerializationType: 'WFTextTokenString', Value: {string}});
        const bool = Value => ({WFSerializationType: 'WFNumberSubstitutableState', Value});
        const row = Value => ({WFItemType: 4, WFValue: bool(Value)});
        window.originalBooleanData = {WFWorkflowActions: [
            {WFWorkflowActionIdentifier: 'is.workflow.actions.dictionary', WFWorkflowActionParameters: {WFItems: {Value: {WFDictionaryFieldValueItems: [{WFKey: text('enabled'), ...row(true)}, {WFKey: text('disabled'), ...row(false)}]}}}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.list', WFWorkflowActionParameters: {WFItems: [row(true), row(false)]}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {}},
        ]};
        window.originalBooleanJSON = JSON.stringify(window.originalBooleanData);
        window.booleanPreview = new ShortcutPreview({selector: '#shortcut-preview', data: window.originalBooleanData, header: true, meta: false, variables: false});
        return {cardCount: document.querySelectorAll('.card').length, count: document.querySelector('.sp-header-action-count').textContent, states: [...document.querySelectorAll('.toggle input')].map(input => input.checked), diagnostics: window.booleanPreview.diagnostics};
    });
    const controls = page.locator('#shortcut-preview .toggle');
    assert.equal(await controls.count(), 4);
    for (let index = 0; index < 4; index++) {
        const toggle = controls.nth(index);
        const input = toggle.locator('input');
        const before = await input.evaluate(node => ({checked: node.checked, display: getComputedStyle(node).display, disabled: node.disabled, tabIndex: node.tabIndex, pointerEvents: getComputedStyle(node.parentElement).pointerEvents}));
        await input.focus();
        const actuallyFocused = await input.evaluate(node => document.activeElement === node);
        await page.keyboard.press('Space');
        const after = await input.isChecked();
        result.cases.push({index, before, actuallyFocused, after, accessibleValue: await toggle.locator('..').ariaSnapshot()});
    }
    result.previewAccessibility = await page.locator('#shortcut-preview').ariaSnapshot();
    result.sourcePreserved = await page.evaluate(() => JSON.stringify(window.originalBooleanData) === window.originalBooleanJSON && JSON.stringify(window.booleanPreview.data) === window.originalBooleanJSON);
    result.keyboardMutationObserved = result.cases.some(item => item.after !== item.before.checked);
    result.booleanAccessibleStateMissing = result.cases.every(item => item.accessibleValue === '');
    assert.equal(result.sourcePreserved, true); assert.equal(result.render.cardCount, 3); assert.equal(result.render.count, '3 actions');
    assert.deepEqual(result.render.diagnostics, []); assert.deepEqual(result.pageErrors, []);
    result.status = 'OBSERVED_ORIGINAL_RENDERING';
} catch (error) {
    result.status = 'FAIL_SETUP_OR_GUARD'; result.error = error.stack; process.exitCode = 1;
} finally {
    if (browser) await browser.close(); await server.close(); await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = hashes(); result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourceBytesPreserved) {result.status = 'FAIL_SOURCE_MUTATED'; process.exitCode = 1;}
    result.finishedAt = new Date().toISOString();
    await writeFile(resolve(output, 'intake-probe.original.json'), JSON.stringify(result, null, 2) + '\n', {flag: 'wx'});
    console.log(JSON.stringify({...result, inputsBefore: undefined, inputsAfter: undefined}, null, 2));
}
