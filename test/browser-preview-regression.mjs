// Optional browser gate: install Playwright/Chromium, then run this file.
// PLAYWRIGHT_MODULE may select an existing authorized Playwright installation.
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import {browserTestHost} from './helpers/browser-test-host.mjs';

const root = resolve(process.env.PREVIEW_TEST_ROOT ?? '.');
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-browser-cache-'));
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const server = await createServer({plugins: [browserTestHost()],
    root, cacheDir, configFile: false, logLevel: 'error',
    resolve: {alias: {'~': resolve(root, 'src')}},
    server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}},
});
await server.listen();
const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE});
const page = await browser.newPage();
const results = [];
try {
    const address = server.httpServer.address();
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await page.setContent('<!doctype html><html><body><div id="shortcut-preview"></div></body></html>');
    await page.evaluate(async () => {
        window.previewModule = await import('/src/main.ts');
        window.actionDefinitions = (await import('/src/actions.ts')).actions;
        window.renderModule = await import('/src/render.ts');
        window.valueModule = await import('/src/value.ts');
        window.makeAction = (identifier, parameters = {}) => ({
            WFWorkflowActionIdentifier: `is.workflow.actions.${identifier}`,
            WFWorkflowActionParameters: parameters,
        });
        window.makeMarker = (identifier, mode, id, parameters = {}) => window.makeAction(identifier, {
            ...parameters, WFControlFlowMode: mode, GroupingIdentifier: id,
        });
        window.previewInstance = new window.previewModule.ShortcutPreview({
            selector: '#shortcut-preview', data: {WFWorkflowActions: []},
            header: true, meta: false, variables: false,
        });
        window.showActions = actions => window.previewInstance.load({WFWorkflowActions: actions});
        window.cardDepths = () => [...document.querySelectorAll('#shortcut-preview .card')].map(card => {
            let depth = 0;
            for (let parent = card.parentElement; parent; parent = parent.parentElement) {
                if (parent.classList.contains('sp-sub-container')) depth++;
            }
            return depth;
        });
    });

    async function check(name, read, expected) {
        try {
            const actual = await page.evaluate(read);
            assert.deepEqual(actual, expected);
            results.push({name, status: 'PASS'});
        } catch (error) {
            results.push({name, status: 'FAIL', error: error.message});
        }
    }

    await check('nested If/Menu/Repeat keeps all fourteen cards including Nothing and end markers', () => {
        const m = window.makeMarker, a = window.makeAction;
        const actions = [m('conditional', 0, 'if'), m('choosefrommenu', 0, 'menu', {WFMenuItems: ['A', 'B']}),
            m('choosefrommenu', 1, 'menu', {WFMenuItemTitle: 'A'}), m('repeat.count', 0, 'repeat', {WFRepeatCount: 2}),
            a('nothing'), a('nothing'), m('repeat.count', 2, 'repeat'),
            m('choosefrommenu', 1, 'menu', {WFMenuItemTitle: 'B'}), a('nothing'), m('choosefrommenu', 2, 'menu'),
            m('conditional', 1, 'if'), a('nothing'), m('conditional', 2, 'if'), a('nothing')];
        const before = JSON.stringify(actions);
        window.showActions(actions);
        return {depths: window.cardDepths(), count: document.querySelector('.sp-header-action-count').textContent,
            unchanged: JSON.stringify(actions) === before,
            endings: [...document.querySelectorAll('.sp-action-title')].map(el => el.textContent).filter(text => text.startsWith('End '))};
    }, {depths: [0, 1, 1, 2, 3, 3, 2, 1, 2, 1, 0, 1, 0, 0], count: '14 actions', unchanged: true, endings: ['End Repeat', 'End If']});

    await check('an unterminated group retains the first card and complete root', () => {
        window.showActions([window.makeMarker('conditional', 0, 'open'), window.makeAction('nothing')]);
        return {depths: window.cardDepths(), root: !!document.querySelector('#shortcut-preview > .sp-container')};
    }, {depths: [0, 1], root: true});

    await check('a new load resets nesting and prior action connections', () => {
        window.showActions([window.makeAction('gettext', {UUID: 'old', WFTextActionText: 'old'})]);
        window.showActions([window.makeAction('showresult', {Text: {Value: {Type: 'ActionOutput', OutputUUID: 'old'}}})]);
        return {depths: window.cardDepths(), linked: document.querySelectorAll('.sp-linked-action').length};
    }, {depths: [0], linked: 0});

    await check('orphan and crossing markers retain every card without invalid container access', () => {
        window.showActions([window.makeMarker('conditional', 2, 'orphan'), window.makeAction('nothing'),
            window.makeMarker('repeat.each', 0, 'inner'), window.makeMarker('conditional', 2, 'wrong'),
            window.makeMarker('repeat.each', 2, 'inner'), window.makeAction('nothing')]);
        return window.cardDepths();
    }, [0, 0, 0, 1, 0, 0]);

    await check('null parameter values do not stop the remaining shortcut', () => {
        window.showActions([window.makeAction('gettext', {UUID: 'text', WFTextActionText: 'first'}),
            window.makeAction('showresult', {Text: null}), window.makeAction('nothing')]);
        return document.querySelectorAll('#shortcut-preview .card').length;
    }, 3);

    await check('malformed specialized action falls back to complete visible parameters', () => {
        window.showActions([window.makeMarker('choosefrommenu', 0, 'menu', {WFMenuPrompt: 'Keep this prompt'}),
            window.makeMarker('choosefrommenu', 2, 'menu'), window.makeAction('nothing')]);
        return {count: document.querySelectorAll('#shortcut-preview .card').length,
            prompt: document.querySelector('#shortcut-preview').textContent.includes('Keep this prompt')};
    }, {count: 3, prompt: true});

    await check('Hebrew/emoji rich token order uses exact UTF16 ranges, not dictionary insertion order', () => {
        const value = {WFSerializationType: 'WFTextTokenString', Value: {
            string: 'אב😀 \uFFFC + \uFFFC סוף', attachmentsByRange: {
                '{9, 1}': {Type: 'Variable', VariableName: 'second'},
                '{5, 1}': {Type: 'Variable', VariableName: 'first'},
            },
        }};
        const rendered = window.valueModule.renderValue(value);
        return [...rendered.querySelectorAll('.sp-variable-value')].map(el => el.lastElementChild.textContent);
    }, ['first', 'second']);

    await check('literal placeholders and HTML-looking text retain their exact text', () => {
        const value = {WFSerializationType: 'WFTextTokenString', Value: {
            string: '\uFFFC literal \uFFFC <b>&amp;</b>',
            attachmentsByRange: {'{10, 1}': {Type: 'Variable', VariableName: 'real'}},
        }};
        const rendered = window.valueModule.renderValue(value);
        const simple = window.valueModule.renderValue('<img src=x onerror="window.testTriggered=true"> &amp;');
        return {before: rendered.firstChild.textContent, after: rendered.lastChild.textContent,
            simple: simple.textContent, htmlElements: simple.querySelectorAll('img').length};
    }, {before: '\uFFFC literal ', after: ' <b>&amp;</b>', simple: '<img src=x onerror="window.testTriggered=true"> &amp;', htmlElements: 0});

    await check('unknown wrapper fields and malformed token ranges remain fully visible', () => {
        const value = {WFSerializationType: 'WFTextTokenString', Opaque: {UUID: 'preserve'}, Value: {
            string: '😀\uFFFC', attachmentsByRange: {'{1, 1}': {Type: 'Variable', VariableName: 'wrong'}},
        }};
        const rendered = window.valueModule.renderValue(value);
        return {original: rendered.textContent === JSON.stringify(value, null, 2), tokens: rendered.querySelectorAll('.sp-variable-value').length};
    }, {original: true, tokens: 0});

    await check('opaque Value payloads never become an empty or lossy variable chip', () => {
        const values = [
            {Value: {Opaque: {UUID: 'preserve'}, count: 2}},
            {Value: {Type: 'ActionOutput', OutputUUID: 'producer', Opaque: [1, 2]}},
            {Variable: {Value: {Type: 'Variable', VariableName: 'name'}, Opaque: true}},
            {workflowName: 'Keep me', Extra: {UUID: 'keep'}},
        ];
        return values.every(value => window.valueModule.renderValue(value).textContent === JSON.stringify(value, null, 2));
    }, true);

    await check('date, otherwise-if, quantity and zero upper bound survive conditional rendering', () => {
        const show = params => window.actionDefinitions.conditional.render(document.createElement('div'), params).textContent;
        return [
            show({WFCondition: 0, WFDate: '2027-01-01'}).includes('is before'),
            show({WFCondition: 2, WFDate: '2027-01-01', WFControlFlowMode: 1}).includes('Otherwise if'),
            show({WFCondition: 1003, WFNumberValue: -1, WFAnotherNumber: 0}).includes('and0'),
            show({WFCondition: 1001, WFDuration: {WFSerializationType: 'WFQuantityFieldValue',
                Value: {Magnitude: 3, Unit: 'weeks'}}}).includes('3 weeks'),
        ];
    }, [true, true, true, true]);

    await check('automation triggers render beside the original action list', () => {
        window.previewInstance.load({
            WFWorkflowActions: [window.makeAction('nothing')],
            WFWorkflowTriggers: [{WFTriggerIdentifier: 'WFBatteryLevelTrigger',
                WFTriggerSerializedParameters: {WFBatteryLevel: 49.99}, WFTriggerUUID: 'example'}],
        });
        const text = document.querySelector('#shortcut-preview').textContent;
        return [text.includes('When battery level'), text.includes('50%'), text.includes('Nothing')];
    }, [true, true, true]);

    await check('rendering conditional variants does not mutate shared catalog metadata', () => {
        const definition = window.actionDefinitions.conditional;
        const before = JSON.stringify(definition);
        Object.freeze(definition);
        for (const mode of [0, 1, 2, 0]) definition.render(document.createElement('div'), {WFControlFlowMode: mode});
        return JSON.stringify(definition) === before;
    }, true);
} finally {
    await browser.close();
    await server.close();
    await rm(cacheDir, {recursive: true, force: true});
}
console.log(JSON.stringify({root, cases: results.length, passed: results.filter(r => r.status === 'PASS').length, results}, null, 2));
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1;
