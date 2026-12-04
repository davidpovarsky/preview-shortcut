import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const root = '/workspace/scratch/829c3c5d0c51/preview-shortcut-supplementary';
const output = '/workspace/scratch/829c3c5d0c51/preview-nested-value-evidence';
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require('playwright');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
assert.equal(git('rev-parse', 'HEAD'), 'd6b4dae19ce7ec5c9bddf2f55beab3196d5ec5d0');
assert.equal(git('status', '--porcelain'), '');
const paths = git('ls-files', '-z').split('\0').filter(Boolean);
const hashes = () => Object.fromEntries(paths.map(path => [path, createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex')]));
const result = {schema: 'preview-nested-value-intake/1', sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), inputsBefore: hashes(), startedAt: new Date().toISOString(), cases: [], status: 'INCOMPLETE'};
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-nested-intake-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}}, server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
server.middlewares.use((req, res, next) => {
    if (req.url !== '/') return next();
    res.setHeader('Content-Type', 'text/html');
    res.end('<!doctype html><html><body><div id="shortcut-preview"></div></body></html>');
});
let browser;
try {
    await server.listen();
    browser = await chromium.launch({headless: true, executablePath: '/tmp/chromium'});
    result.browserVersion = browser.version();
    result.browserSHA256 = createHash('sha256').update(readFileSync('/tmp/chromium')).digest('hex');
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
    await page.setContent('<!doctype html><html><body><div id="shortcut-preview"></div></body></html>');
    result.cases = await page.evaluate(async () => {
        const {ShortcutPreview} = await import('/src/main.ts');
        const instance = new ShortcutPreview({selector: '#shortcut-preview', data: {WFWorkflowActions: []}, header: true, meta: false, variables: false});
        const text = string => ({WFSerializationType: 'WFTextTokenString', Value: {string}});
        const dict = items => ({WFSerializationType: 'WFDictionaryFieldValue', Value: {WFDictionaryFieldValueItems: items}});
        const row = (key, type, value) => ({WFKey: text(key), WFItemType: type, WFValue: value});
        const leaf = row('leaf', 0, text('שלום😀 <b>literal</b>'));
        const specimens = [
            {name: 'known-boolean-wrapper', value: row('flag', 4, {Value: true, WFSerializationType: 'WFNumberSubstitutableState'})},
            {name: 'opaque-boolean-wrapper-field', value: row('flag', 4, {Value: true, WFSerializationType: 'WFNumberSubstitutableState', OpaqueExtra: {marker: 'must-remain-visible-67096aab'}})},
            {name: 'canonical-single-dictionary-wrapper', value: row('nested', 1, dict([leaf]))},
            {name: 'legacy-double-dictionary-wrapper', value: row('nested', 1, {WFSerializationType: 'WFDictionaryFieldValue', Value: dict([leaf])})},
            {name: 'typed-dictionary-reference', value: row('dynamic', 1, {WFSerializationType: 'WFTextTokenAttachment', Value: {Type: 'ActionOutput', OutputUUID: '00000000-0000-4000-8000-000000000001', OutputName: 'producer'}})},
        ];
        return specimens.map(specimen => {
            const actions = [
                {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000001', WFTextActionText: 'producer'}},
                {WFWorkflowActionIdentifier: 'is.workflow.actions.dictionary', WFWorkflowActionParameters: {WFItems: dict([specimen.value])}},
                {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {}},
            ];
            const original = JSON.stringify(actions);
            instance.load({WFWorkflowActions: actions});
            const cards = [...document.querySelectorAll('#shortcut-preview .card')];
            const card = cards[1];
            return {name: specimen.name, actions, unchanged: JSON.stringify(actions) === original,
                cardCount: cards.length, countLabel: document.querySelector('.sp-header-action-count')?.textContent,
                indices: cards.map(card => card.getAttribute('data-action-index')),
                treeRows: [...card.querySelectorAll('.tree-row')].map(row => row.textContent),
                variables: [...card.querySelectorAll('.sp-variable-value')].map(node => node.textContent),
                checked: card.querySelectorAll('input[type="checkbox"]:checked').length,
                raw: [...card.querySelectorAll('.sp-raw-value')].map(node => node.textContent),
                text: card.textContent, html: card.innerHTML, diagnostics: instance.diagnostics};
        });
    });
    for (const item of result.cases) {
        assert.equal(item.unchanged, true);
        assert.equal(item.cardCount, 3);
        assert.equal(item.countLabel, '3 actions');
        assert.deepEqual(item.indices, ['0', '1', '2']);
    }
    result.status = 'OBSERVED_ORIGINAL_RENDERING';
} catch (error) {
    result.status = 'FAIL_SETUP_OR_GUARD';
    result.error = error.stack;
    process.exitCode = 1;
} finally {
    if (browser) await browser.close();
    await server.close();
    await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = hashes();
    result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourceBytesPreserved) {result.status = 'FAIL_SOURCE_MUTATED'; process.exitCode = 1;}
    result.finishedAt = new Date().toISOString();
    await writeFile(resolve(output, 'intake-probe02.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({...result, inputsBefore: undefined, inputsAfter: undefined, cases: result.cases.map(({html, actions, ...rest}) => rest)}, null, 2));
}
