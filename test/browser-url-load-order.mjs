import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Exercise the original browser fetch/parser/renderer against controlled real
// HTTP responses. No fetch or public load implementation is mocked or replaced.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? 'url-load-browser-evidence');
await mkdir(output);
const require = createRequire(resolve(root, 'package.json'));
const {createServer} = await import(pathToFileURL(require.resolve('vite')).href);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browserPath = process.env.CHROMIUM_EXECUTABLE;
const sha = data => createHash('sha256').update(data).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const paths = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).sort();
const hashes = () => Object.fromEntries(paths.map(path => [path, sha(readFileSync(resolve(root, path)))]));
const result = {schema: 'preview-url-load-order-browser/1', startedAt: new Date().toISOString(),
    sourceCommit: git('rev-parse', 'HEAD'), sourceTree: git('rev-parse', 'HEAD^{tree}'), sourceStatus: git('status', '--porcelain'),
    inputsBefore: hashes(), testSourceSHA256: sha(readFileSync(fileURLToPath(import.meta.url))),
    browserSHA256: browserPath ? sha(readFileSync(browserPath)) : null, cases: [], pageErrors: [], requests: [], status: 'INCOMPLETE'};
const pending = new Map();
const arrivals = new Map();
const cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-url-order-'));
const server = await createServer({root, cacheDir, configFile: false, logLevel: 'error', resolve: {alias: {'~': resolve(root, 'src')}},
    plugins: [{name: 'controlled-qualification-http', configureServer(server) {
        server.middlewares.use((request, response, next) => {
            if (request.url === '/__url_host') {
                response.writeHead(200, {'Content-Type': 'text/html'});
                response.end('<!doctype html><html><body><div id="preview-a"></div><div id="preview-b"></div></body></html>');
                return;
            }
            if (!request.url.startsWith('/__url_order/')) return next();
            result.requests.push({path: request.url, method: request.method, event: 'received'});
            pending.set(request.url, response); arrivals.get(request.url)?.();
        });
    }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
const workflow = (name, count) => ({WFWorkflowName: name, WFWorkflowActions: Array.from({length: count}, (_, index) => ({
    WFWorkflowActionIdentifier: 'is.workflow.actions.nothing',
    WFWorkflowActionParameters: {UUID: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`},
}))});
const waitForRequest = path => new Promise((resolve, reject) => {
    if (pending.has(path)) return resolve();
    const timer = setTimeout(() => reject(new Error('Missing real HTTP request: ' + path)), 5000);
    arrivals.set(path, () => {clearTimeout(timer); resolve();});
});
const settle = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const request = async (page, path, key = 'a') => {
    const returned = await page.evaluate(({path, key}) => typeof window.previews[key].loadURL(path), {path, key});
    assert.equal(returned, 'undefined', 'The public loadURL return contract is unchanged');
    await waitForRequest(path);
};
const release = async (page, path, body, status = 200) => {
    const observed = page.waitForResponse(response => new URL(response.url()).pathname === path, {timeout: 5000});
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    const response = pending.get(path);
    response.writeHead(status, {'Content-Type': 'application/json'}); response.end(text); pending.delete(path);
    result.requests.push({path, event: 'completed', status, bodySHA256: sha(text)});
    await (await observed).finished(); await settle(page);
};
const create = (page, data, key = 'a', url) => page.evaluate(({data, key, url}) => {
    window.previews[key] = new window.ShortcutPreview({selector: '#preview-' + key, data, url, header: true, meta: false, variables: false, framework7: window.previews.a?.framework7});
}, {data, key, url});
const snapshot = (page, key = 'a') => page.evaluate(key => {
    const instance = window.previews[key], element = document.querySelector('#preview-' + key);
    const cards = [...element.querySelectorAll('[data-action-index]')];
    return {data: instance.data, url: instance.url, title: element.querySelector('.sp-header-title')?.textContent,
        count: element.querySelector('.sp-header-action-count')?.textContent, cards: cards.length,
        indices: cards.map(card => card.getAttribute('data-action-index')), IDs: cards.map(card => card.id),
        titles: cards.map(card => card.querySelector('.sp-action-title').textContent), diagnostics: instance.diagnostics,
        catalogPreserved: JSON.stringify(window.urlCatalog) === window.urlCatalogBefore};
}, key);
const assertDocument = (state, data) => {
    assert.deepEqual(state.data, data, 'Only the latest requested document may remain current');
    assert.equal(state.title, data.WFWorkflowName); assert.equal(state.cards, data.WFWorkflowActions.length);
    assert.equal(state.count, `${data.WFWorkflowActions.length} actions`);
    assert.deepEqual(state.indices, data.WFWorkflowActions.map((_, index) => String(index)));
    assert.deepEqual(state.IDs, data.WFWorkflowActions.map(action => 'action-' + action.WFWorkflowActionParameters.UUID));
    assert.deepEqual(state.titles, data.WFWorkflowActions.map(() => 'Nothing'));
    assert.deepEqual(state.diagnostics, []); assert.equal(state.catalogPreserved, true);
};
const direct = async (page, data) => {
    const untouched = await page.evaluate(data => {
        const before = JSON.stringify(data); const returned = window.previews.a.load(data);
        return {untouched: JSON.stringify(data) === before, returnType: typeof returned};
    }, data);
    assert.equal(untouched.untouched, true); assert.equal(untouched.returnType, 'undefined');
};
const cases = [
    ['url-load-order/latest-url-wins', async (page, test) => {
        const older = '/__url_order/latest/older', newer = '/__url_order/latest/newer';
        const latest = workflow('Newer URL', 3);
        await create(page, undefined, 'a', older); await waitForRequest(older);
        await request(page, newer); await release(page, newer, latest);
        test.beforeOlder = await snapshot(page); assertDocument(test.beforeOlder, latest);
        await release(page, older, workflow('Older URL', 1)); test.afterOlder = await snapshot(page);
        assertDocument(test.afterOlder, latest); assert.equal(test.afterOlder.url, newer);
    }],
    ['url-load-order/direct-load-supersedes-url', async (page, test) => {
        const path = '/__url_order/direct/pending', latest = workflow('Opened directly', 2);
        await create(page, workflow('Initial', 0)); await request(page, path); await direct(page, latest);
        test.beforeOlder = await snapshot(page); assertDocument(test.beforeOlder, latest);
        await release(page, path, workflow('Superseded URL', 1)); test.afterOlder = await snapshot(page); assertDocument(test.afterOlder, latest);
    }],
    ['url-load-order/pending-response-body-is-stale', async (page, test) => {
        const path = '/__url_order/body/pending', latest = workflow('Opened after headers', 2);
        await create(page, workflow('Initial', 0)); await request(page, path);
        const observed = page.waitForResponse(response => new URL(response.url()).pathname === path, {timeout: 5000});
        const response = pending.get(path); response.writeHead(200, {'Content-Type': 'application/json'}); response.flushHeaders();
        const browserResponse = await observed;
        test.headersObserved = browserResponse.status(); await direct(page, latest);
        const body = JSON.stringify(workflow('Body finished too late', 1)); response.end(body); pending.delete(path);
        result.requests.push({path, event: 'body-completed', status: 200, bodySHA256: sha(body)});
        await browserResponse.finished(); await settle(page); test.afterBody = await snapshot(page); assertDocument(test.afterBody, latest);
    }],
    ['url-load-order/stale-http-error-is-not-current', async (page, test) => {
        const older = '/__url_order/error/older', newer = '/__url_order/error/newer', latest = workflow('Current valid URL', 3);
        await create(page, workflow('Initial', 0)); await request(page, older); await request(page, newer);
        await release(page, newer, latest); await release(page, older, 'superseded HTTP failure', 503);
        test.current = await snapshot(page); assertDocument(test.current, latest);
        assert.deepEqual(test.previewErrors, [], 'A superseded request must not report an error for the current document');
    }],
    ['url-load-order/current-http-error-still-reported', async (page, test) => {
        const path = '/__url_order/error/current', initial = workflow('Last valid document', 2);
        await create(page, initial); await request(page, path); await release(page, path, 'current HTTP failure', 503);
        test.current = await snapshot(page); assertDocument(test.current, initial);
        assert.equal(test.previewErrors.length, 1); assert.match(test.previewErrors[0], /Unable to load shortcut \(503\)/);
    }],
    ['url-load-order/current-parse-error-still-reported', async (page, test) => {
        const path = '/__url_order/error/parse';
        await create(page, workflow('Prior parse control', 2)); await request(page, path);
        await release(page, path, '<plist><dict><key>broken</key>');
        test.current = await snapshot(page);
        assert.equal(test.previewErrors.length, 1, 'The latest parser error must still reach the original logger');
    }],
    ['url-load-order/instances-remain-independent', async (page, test) => {
        const first = workflow('Preview A', 2), second = workflow('Preview B', 3);
        await create(page, workflow('Initial A', 0)); await create(page, workflow('Initial B', 0), 'b');
        await request(page, '/__url_order/instances/a'); await request(page, '/__url_order/instances/b', 'b');
        await release(page, '/__url_order/instances/a', first); await release(page, '/__url_order/instances/b', second);
        test.a = await snapshot(page); test.b = await snapshot(page, 'b'); assertDocument(test.a, first); assertDocument(test.b, second);
    }],
];
let browser;
try {
    await server.listen(); browser = await chromium.launch({headless: true, executablePath: browserPath});
    result.browserVersion = browser.version();
    for (const [id, run] of cases) {
        const test = {id, status: 'INCOMPLETE', previewErrors: [], pageErrors: []};
        const page = await browser.newPage();
        page.on('pageerror', error => {test.pageErrors.push(error.message); result.pageErrors.push(error.message);});
        page.on('console', message => {if (message.type() === 'error' && message.text().startsWith('[preview-shortcut]')) test.previewErrors.push(message.text());});
        try {
            await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__url_host`);
            await page.evaluate(async () => {
                window.ShortcutPreview = (await import('/src/main.ts')).ShortcutPreview;
                window.urlCatalog = (await import('/src/actions.ts')).actions;
                window.urlCatalogBefore = JSON.stringify(window.urlCatalog); window.previews = {};
            });
            await run(page, test); assert.deepEqual(test.pageErrors, []); test.status = 'PASS';
        } catch (error) {test.status = 'FAIL'; test.error = error.stack;}
        finally {await page.close();}
        result.cases.push(test);
    }
    result.status = result.cases.length === cases.length && result.cases.every(test => test.status === 'PASS') && result.pageErrors.length === 0 ? 'PASS_ACTUAL_HTTP_AND_RENDERER' : 'FAIL';
} catch (error) {result.status = 'FAIL_SETUP'; result.error = error.stack;}
finally {
    if (browser) await browser.close();
    for (const response of pending.values()) response.destroy();
    await server.close(); await rm(cacheDir, {recursive: true, force: true});
    result.inputsAfter = hashes(); result.sourceBytesPreserved = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
    if (!result.sourceBytesPreserved) result.status = 'FAIL_SOURCE_MUTATED';
    result.finishedAt = new Date().toISOString();
    await writeFile(resolve(output, 'result.original.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, browser: result.browserVersion, sourceBytesPreserved: result.sourceBytesPreserved, cases: result.cases.map(test => ({id: test.id, status: test.status, error: test.error}))}, null, 2));
    if (result.status !== 'PASS_ACTUAL_HTTP_AND_RENDERER') process.exitCode = 1;
}
