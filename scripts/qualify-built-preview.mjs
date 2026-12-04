// Shipping smoke only: serve the real built package assets, never /src or Vite.
// The unchanged component drivers retain their own separate source-based scope.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync, lstatSync, realpathSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve, relative, extname} from 'node:path';

const root = resolve(process.env.PREVIEW_SOURCE);
const output = resolve(process.env.PREVIEW_EVIDENCE);
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {chromium} = require(process.env.PLAYWRIGHT_MODULE);
const packageInfo = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const sha = body => createHash('sha256').update(body).digest('hex');
const exports = {
    module: packageInfo.exports['.'].import,
    css: packageInfo.exports['./css'],
    declarations: packageInfo.typings,
};
const assets = {};
for (const [role, value] of Object.entries(exports)) {
    assert.equal(typeof value, 'string');
    const path = resolve(root, value);
    assert.ok(relative(resolve(root, 'dist'), path) && !relative(resolve(root, 'dist'), path).startsWith('..'));
    assert.equal(realpathSync(path), path);
    assert.ok(lstatSync(path).isFile());
    const body = readFileSync(path);
    assert.ok(body.length > 0);
    assets[role] = {path: relative(root, path), bytes: body.length, sha256: sha(body)};
}
const result = {schema: 'preview-built-dist-shipping-smoke/1', status: 'INCOMPLETE',
    assets, requests: [], errors: [], cases: [], sourceDriversReinterpretedAsDist: false};
const html = '<!doctype html><html><head><link rel="icon" href="data:,"><link rel="stylesheet" href="/' + assets.css.path + '"></head><body><div id="preview" style="position:relative;width:900px;min-height:500px"></div></body></html>';
const server = createServer((request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
    result.requests.push(pathname);
    if (pathname === '/') {
        response.writeHead(200, {'Content-Type': 'text/html'}); response.end(html); return;
    }
    const path = resolve(root, '.' + pathname);
    const rel = relative(resolve(root, 'dist'), path);
    if (pathname.startsWith('/dist/') && rel && !rel.startsWith('..')) {
        try {
            assert.equal(realpathSync(path), path);
            const body = readFileSync(path);
            const contentType = {'.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2'}[extname(path)] ?? 'application/octet-stream';
            response.writeHead(200, {'Content-Type': contentType}); response.end(body); return;
        } catch (error) {result.errors.push(String(error));}
    }
    response.writeHead(404); response.end();
});
let browser;
try {
    await new Promise((accept, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', accept);});
    browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE});
    result.browserVersion = browser.version();
    const page = await browser.newPage({viewport: {width: 1100, height: 900}});
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => result.errors.push(error.message));
    const origin = 'http://127.0.0.1:' + server.address().port;
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(origin + '/');
    const initial = await page.evaluate(async modulePath => {
        const api = await import(modulePath);
        const text = 'שלום e\u0301 😀 <b>literal</b>';
        const input = {WFWorkflowName: 'Built package שלום', WFWorkflowActions: [
            {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000001', WFTextActionText: text}},
            {WFWorkflowActionIdentifier: 'example.shipping.unknown', WFWorkflowActionParameters: {UUID: '00000000-0000-4000-8000-000000000002', Original: text}},
            {WFWorkflowActionIdentifier: 'is.workflow.actions.nothing', WFWorkflowActionParameters: {}},
        ]};
        const original = JSON.stringify(input);
        api.registerActionMetadata([['example.shipping.unknown', {title: 'Shipping metadata שלום', params: {Original: 'Original field'}}]]);
        window.shippingPreview = new api.ShortcutPreview({selector: '#preview', data: input, header: true, meta: false, variables: false});
        window.shippingOriginal = input; window.shippingBefore = original;
        window.shippingOldCards = [...document.querySelectorAll('#preview .card')];
        await document.fonts.ready;
        return {dev: api.dev, inputUnchanged: JSON.stringify(input) === original,
            title: document.querySelector('.sp-header-title').textContent,
            count: document.querySelector('.sp-header-action-count').textContent,
            indices: window.shippingOldCards.map(card => card.getAttribute('data-action-index')),
            ids: window.shippingOldCards.map(card => card.id),
            titles: window.shippingOldCards.map(card => card.querySelector('.sp-action-title')?.textContent),
            exactTextVisible: document.querySelector('#preview').textContent.includes(text),
            sourceMarkupElements: document.querySelectorAll('#preview b').length,
            visible: window.shippingOldCards.every(card => card.getBoundingClientRect().width > 0 && card.getBoundingClientRect().height > 0),
            stylesheets: [...document.styleSheets].map(sheet => sheet.href),
            diagnostics: window.shippingPreview.diagnostics};
    }, '/' + assets.module.path);
    assert.equal(initial.dev, false);
    assert.equal(initial.inputUnchanged, true);
    assert.equal(initial.title, 'Built package שלום');
    assert.equal(initial.count, '3 actions');
    assert.deepEqual(initial.indices, ['0', '1', '2']);
    assert.deepEqual(initial.ids, ['action-00000000-0000-4000-8000-000000000001', 'action-00000000-0000-4000-8000-000000000002', '']);
    assert.deepEqual(initial.titles, ['Text', 'Shipping metadata שלום', 'Nothing']);
    assert.equal(initial.exactTextVisible, true);
    assert.equal(initial.sourceMarkupElements, 0);
    assert.equal(initial.visible, true);
    assert.ok(initial.stylesheets.includes(origin + '/' + assets.css.path));
    assert.deepEqual(initial.diagnostics, []);
    result.cases.push({id: 'built-dist/public-load-and-package-assets', status: 'PASS', actual: initial});
    const reload = await page.evaluate(() => {
        const data = {WFWorkflowName: 'Reloaded built package', WFWorkflowActions: [
            {WFWorkflowActionIdentifier: 'is.workflow.actions.gettext', WFWorkflowActionParameters: {WFTextActionText: 'New source 😀'}},
        ]};
        const before = JSON.stringify(data);
        window.shippingPreview.load(data);
        return {oldCardsDetached: window.shippingOldCards.every(card => !card.isConnected),
            oldInputUnchanged: JSON.stringify(window.shippingOriginal) === window.shippingBefore,
            newInputUnchanged: JSON.stringify(data) === before,
            count: document.querySelector('.sp-header-action-count').textContent,
            cards: document.querySelectorAll('#preview .card').length,
            textVisible: document.querySelector('#preview').textContent.includes('New source 😀'),
            diagnostics: window.shippingPreview.diagnostics};
    });
    assert.deepEqual(reload, {oldCardsDetached: true, oldInputUnchanged: true, newInputUnchanged: true, count: '1 actions', cards: 1, textVisible: true, diagnostics: []});
    result.cases.push({id: 'built-dist/public-reload-preserves-source', status: 'PASS', actual: reload});
    await page.screenshot({path: resolve(output, 'built-package.png'), fullPage: true});
    assert.deepEqual(result.errors, []);
    assert.ok(result.requests.includes('/' + assets.module.path));
    assert.ok(result.requests.includes('/' + assets.css.path));
    assert.ok(result.requests.every(path => path === '/' || path.startsWith('/dist/')));
    result.status = 'PASS_BUILT_DIST_PUBLIC_API_SMOKE';
} catch (error) {
    result.status = 'FAIL'; result.error = error.stack;
} finally {
    if (browser) await browser.close();
    await new Promise(accept => server.close(accept));
    for (const row of Object.values(assets)) assert.equal(sha(readFileSync(resolve(root, row.path))), row.sha256);
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n', {flag: 'wx'});
    console.log(JSON.stringify({status: result.status, cases: result.cases.map(row => ({id: row.id, status: row.status}))}));
    if (result.status !== 'PASS_BUILT_DIST_PUBLIC_API_SMOKE') process.exitCode = 1;
}
