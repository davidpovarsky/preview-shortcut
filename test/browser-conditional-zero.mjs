import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Opt-in regression. Supply the retained original fixture JSON explicitly; it is not bundled here.
// Its 89-action document is a historical compiler-produced diagnostic, not native acceptance.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? await mkdtemp(resolve(tmpdir(), 'preview-conditional-zero-')));
const fixturePath = process.env.PREVIEW_CONDITIONAL_FIXTURES;
const fixtureSHA = 'c648ad7adb88c43586b947894d679cb3071acc79a2449bc857f8c80d95463390';
const expectedIDs = ['historical-compiler-document', 'legacy-numeric-zero', 'compound-numeric-zero',
    'positive-number-control', 'numeric-string-zero-control', 'missing-number-control'];
const executable = process.env.CHROMIUM_EXECUTABLE ?? '/tmp/chromium';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0').filter(Boolean).sort().map(path => [path, sha(readFileSync(resolve(root, path)))]));
await mkdir(output, {recursive: true});
const result = {schema: 'preview-conditional-zero-browser/1', startedUTC: new Date().toISOString(),
    caseIDs: [], cases: [], pageErrors: [], cleanupErrors: [], status: 'INCOMPLETE'};
let server, browser, cacheDir;
try {
    result.sourceCommit = git('rev-parse', 'HEAD'); result.sourceTree = git('rev-parse', 'HEAD^{tree}');
    result.sourceStatus = git('status', '--porcelain'); result.inputsBefore = inputs();
    result.testSHA256 = sha(readFileSync(fileURLToPath(import.meta.url)));
    assert.ok(fixturePath, 'PREVIEW_CONDITIONAL_FIXTURES must name the retained original fixture JSON.');
    result.fixtureSHA256 = sha(readFileSync(fixturePath));
    assert.equal(result.fixtureSHA256, fixtureSHA);
    const fixtures = JSON.parse(readFileSync(fixturePath, 'utf8'));
    result.caseIDs = fixtures.cases.map(row => row.id);
    assert.deepEqual(result.caseIDs, expectedIDs);
    assert.equal(new Set(result.caseIDs).size, 6);
    result.browserSHA256 = sha(readFileSync(executable));
    assert.equal(result.browserSHA256, '1f698044a68e18c1ce0cce74be25413f176806f19f15a44de5bb02cd578996af');
    const require = createRequire(resolve(root, 'package.json'));
    const vitePath = require.resolve('vite'), playwrightPath = require.resolve('playwright');
    result.stack = {vitePath, viteSHA256: sha(readFileSync(vitePath)), playwrightPath, playwrightSHA256: sha(readFileSync(playwrightPath))};
    const {createServer} = await import(pathToFileURL(vitePath).href);
    const {chromium} = require('playwright');
    cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-conditional-zero-vite-'));
    server = await createServer({root, cacheDir, configFile: false, logLevel: 'error',
        resolve: {alias: {'~': resolve(root, 'src')}},
        plugins: [{name: 'conditional-zero-regression-host', configureServer(instance) {
            instance.middlewares.use((request, response, next) => {
                if (request.url !== '/__conditional_zero_regression') return next();
                response.writeHead(200, {'Content-Type': 'text/html'});
                response.end('<!doctype html><html><body><div id="conditional-zero-host" style="position:relative;width:900px;min-height:900px"></div></body></html>');
            });
        }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
    await server.listen();
    browser = await chromium.launch({executablePath: executable, headless: true});
    result.browserVersion = browser.version(); assert.equal(result.browserVersion, '158.0.8127.0');
    const page = await browser.newPage({viewport: {width: 1000, height: 1100}});
    page.setDefaultTimeout(5000); page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__conditional_zero_regression`);
    await page.evaluate(async () => {
        const api = await import('/src/main.ts');
        const {actions} = await import('/src/actions.ts');
        api.clearActionMetadata();
        window.conditionalZeroRegression = {api, actions, catalogJSON: JSON.stringify(actions),
            instance: null, host: document.querySelector('#conditional-zero-host')};
    });
    for (const [index, fixture] of fixtures.cases.entries()) {
        const row = {id: fixture.id, provenance: fixture.provenance, fixture, status: 'INCOMPLETE'};
        result.cases.push(row);
        try {
        const actual = JSON.parse(await page.evaluate(documentJSON => {
            const data = JSON.parse(documentJSON), state = window.conditionalZeroRegression;
            const host = document.querySelector('#conditional-zero-host');
            const oldRoot = host.querySelector('.sp-container'), oldCards = [...host.querySelectorAll('[data-action-index]')];
            const operation = state.instance ? 'load' : 'constructor';
            if (state.instance) state.instance.load(data);
            else state.instance = new state.api.ShortcutPreview({selector: '#conditional-zero-host', data, header: true, meta: true, variables: false});
            const newRoot = host.querySelector('.sp-container');
            const cards = [...host.querySelectorAll('[data-action-index]')];
            const starts = [];
            for (const [actionIndex, action] of data.WFWorkflowActions.entries()) {
                const p = action.WFWorkflowActionParameters ?? {};
                if (action.WFWorkflowActionIdentifier !== 'is.workflow.actions.conditional' || p.WFControlFlowMode !== 0) continue;
                const card = cards[actionIndex];
                const compoundRows = [...card.querySelectorAll('.sp-condition')];
                const rowValues = compoundRows.length ? compoundRows.map(row => {
                    const flex = [...row.querySelectorAll('[style]')].find(node => node.style.display === 'flex');
                    return flex ? [...flex.children].map(node => ({text: node.textContent, className: node.className, html: node.outerHTML})) : null;
                }) : [(() => {
                    const flex = card.querySelector('.sp-action-title')?.parentElement;
                    return flex ? [...flex.children].slice(1).map(node => ({text: node.textContent, className: node.className, html: node.outerHTML})) : null;
                })()];
                starts.push({actionIndex, headerTitle: card.querySelector('.sp-action-title')?.textContent ?? null,
                    compoundRowCount: compoundRows.length, rows: rowValues.map((cells, rowIndex) => ({rowIndex, cells,
                        operands: cells ? cells.slice(2).map(cell => cell.text) : null})), html: card.innerHTML});
            }
            return JSON.stringify({documentJSON, source: data, previewSource: state.instance.data,
                sourcePreserved: JSON.stringify(data) === documentJSON && JSON.stringify(state.instance.data) === documentJSON,
                catalogPreserved: JSON.stringify(state.actions) === state.catalogJSON,
                operation, hostPreserved: state.host === host, rootReplaced: !oldRoot || oldRoot !== newRoot,
                oldRootDetached: !oldRoot || !oldRoot.isConnected, newRootConnected: newRoot?.isConnected === true,
                oldCardsDetached: oldCards.every(card => !card.isConnected),
                cards: cards.length, indices: cards.map(node => node.dataset.actionIndex), ids: cards.map(node => node.id),
                count: host.querySelector('.sp-header-action-count')?.textContent,
                titles: cards.map(node => node.querySelector('.sp-action-title')?.textContent ?? ''),
                cardBodies: cards.map(node => node.innerHTML), starts, diagnostics: state.instance.diagnostics});
        }, JSON.stringify(fixture.document)));
        const rows = fixture.expectedRows.map(expected => {
            const start = actual.starts.find(row => row.actionIndex === expected.actionIndex);
            const observed = start?.rows.find(row => row.rowIndex === expected.rowIndex);
            return {expected, actualOperands: observed?.operands ?? null,
                displayMatches: JSON.stringify(observed?.operands) === JSON.stringify(expected.expectedOperands)};
        });
        row.actual = actual; row.rows = rows;
        row.displayMatches = rows.every(value => value.displayMatches);
        // Preserve the actual DOM and image before making the operand assertion.

        assert.deepEqual(actual.source, fixture.document); assert.deepEqual(actual.previewSource, fixture.document);
        for (const key of ['sourcePreserved', 'catalogPreserved', 'hostPreserved', 'rootReplaced', 'oldRootDetached',
            'newRootConnected', 'oldCardsDetached']) assert.equal(actual[key], true, key);
        assert.equal(actual.operation, index === 0 ? 'constructor' : 'load');
        const actions = fixture.document.WFWorkflowActions;
        assert.equal(actual.cards, actions.length); assert.equal(actual.count, `${actions.length} actions`);
        assert.deepEqual(actual.indices, actions.map((_, i) => String(i)));
        assert.deepEqual(actual.ids, actions.map(action => action.WFWorkflowActionParameters?.UUID ? 'action-' + action.WFWorkflowActionParameters.UUID : ''));
        assert.equal(actual.titles.filter(title => title === 'Nothing').length,
            actions.filter(action => action.WFWorkflowActionIdentifier === 'is.workflow.actions.nothing').length);
        for (const expected of fixture.expectedRows) {
            const start = actual.starts.find(row => row.actionIndex === expected.actionIndex);
            assert.ok(start, 'Expected conditional start must be an actual card');
            assert.equal(start.headerTitle, 'If');
            assert.ok(start.rows[expected.rowIndex]?.cells?.length >= 2, 'Real input and comparison cells must exist');
        }
        if (fixture.screenshot) {
            const target = page.locator(`#conditional-zero-host [data-action-index="${fixture.screenshotActionIndex}"]`);
            await target.scrollIntoViewIfNeeded();
            const bounds = await target.evaluate(node => {
                const r = node.getBoundingClientRect(), s = getComputedStyle(node);
                return {x: r.x, y: r.y, width: r.width, height: r.height,
                    intersectsViewport: r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight,
                    display: s.display, visibility: s.visibility};
            });
            assert.ok(['x', 'y', 'width', 'height'].every(key => Number.isFinite(bounds[key])));
            assert.equal(bounds.intersectsViewport, true); assert.notEqual(bounds.display, 'none'); assert.notEqual(bounds.visibility, 'hidden');
            await page.evaluate(() => document.fonts.ready);
            const bytes = await target.screenshot({path: resolve(output, fixture.screenshot), caret: 'initial'});
            row.screenshot = {name: fixture.screenshot, bytes: bytes.length, sha256: sha(bytes), bounds,
                scope: 'Selected actual card only; no claim all 89 cards are visible.'};
        }
        assert.deepEqual(actual.diagnostics, []);
        assert.deepEqual(rows.map(value => value.actualOperands), fixture.expectedRows.map(value => value.expectedOperands));
        row.status = 'PASS';
        } catch (error) {row.status = 'FAIL'; row.error = error.stack;}
    }
    assert.deepEqual(result.pageErrors, []); assert.equal(result.cases.length, 6);
    assert.equal(result.cases.reduce((count, row) => count + (row.rows?.length ?? 0), 0), 17);
    result.status = result.cases.every(row => row.status === 'PASS') ? 'PASS' : 'FAIL';
} catch (error) {
    result.status = 'FAIL'; result.error = error.stack;
} finally {
    for (const [name, close] of [['browser', () => browser?.close()], ['server', () => server?.close()],
        ['cache', () => cacheDir ? rm(cacheDir, {recursive: true, force: true}) : undefined]]) {
        try {await close();} catch (error) {result.cleanupErrors.push({name, error: error.stack});}
    }
    try {
        result.inputsAfter = inputs(); result.sourcesUnchanged = JSON.stringify(result.inputsBefore) === JSON.stringify(result.inputsAfter);
        result.sourceStatusAfter = git('status', '--porcelain');
        result.fixtureUnchanged = sha(readFileSync(fixturePath)) === result.fixtureSHA256;
        result.testUnchanged = sha(readFileSync(fileURLToPath(import.meta.url))) === result.testSHA256;
    } catch (error) {result.postflightError = error.stack; result.sourcesUnchanged = false;}
    if (!result.sourcesUnchanged || !result.fixtureUnchanged || !result.testUnchanged || result.sourceStatusAfter !== result.sourceStatus) result.status = 'FAIL_SOURCE_OR_BINDING_CHANGED';
    if (result.cleanupErrors.length) result.status = 'FAIL_CLEANUP';
    result.finishedUTC = new Date().toISOString();
    const path = resolve(output, 'result.original.json');
    await writeFile(path, JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify({status: result.status, cases: result.cases.map(row => ({id: row.id,
        status: row.status, rows: row.rows?.length ?? 0})), sourcesUnchanged: result.sourcesUnchanged,
        fixtureUnchanged: result.fixtureUnchanged, error: result.error, receiptSHA256: sha(readFileSync(path))}));
    if (result.status !== 'PASS') process.exitCode = 1;
}
