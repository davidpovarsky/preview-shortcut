import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Retained output from the original compiler; the controls below are explicitly
// synthetic variations of its carrier shape, never Apple runtime specimens.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const distribution = resolve(process.env.PREVIEW_PACKAGE_DIR);
const output = resolve(process.env.PREVIEW_EVIDENCE);
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fixture = readFileSync(resolve(root, 'test/fixtures/current-v2-carriers.shortcut'));
const fixtureManifest = JSON.parse(readFileSync(resolve(root, 'test/fixtures/current-v2-carriers.json')));
assert.equal(sha(fixture), fixtureManifest.shortcutSHA256);
const bundle = readFileSync(resolve(distribution, 'dist/main.mjs'));
const styles = readFileSync(resolve(distribution, 'dist/main.css'));
await mkdir(output);
const result = {schema: 'preview-v2-carriers-browser/1', startedUTC: new Date().toISOString(),
  testSHA256: sha(readFileSync(fileURLToPath(import.meta.url))), fixtureManifest,
  bundleSHA256: sha(bundle), styleSHA256: sha(styles), cases: [], pageErrors: [], status: 'INCOMPLETE',
  originalCompilerInvocations: 0, nativeRuntimeInvocations: 0};
const module = `import {ShortcutPreview} from '/main.mjs';
  const bytes=await(await fetch('/sample.shortcut')).arrayBuffer();
  window.preview=new ShortcutPreview({selector:'#preview',data:bytes,header:true,meta:true,variables:true});
  window.original=structuredClone(window.preview.data);
  window.before=JSON.stringify(window.original);
  window.replace=value=>{window.preview.destroy();window.preview=new ShortcutPreview({selector:'#preview',data:value,meta:true,variables:true});};
  window.ready=true;`;
const resources = new Map([
  ['/', ['text/html', '<!doctype html><html><head><link rel="stylesheet" href="/main.css"><script type="module" src="/host.mjs"></script></head><body><div id="preview"></div></body></html>']],
  ['/host.mjs', ['text/javascript', module]], ['/main.mjs', ['text/javascript', bundle]],
  ['/main.css', ['text/css', styles]], ['/sample.shortcut', ['application/octet-stream', fixture]],
]);
const server = createServer((request, response) => {
  const resource = resources.get(request.url);
  if (!resource) {response.writeHead(404);response.end();return;}
  response.writeHead(200, {'Content-Type': resource[0], 'Cache-Control': 'no-store'});response.end(resource[1]);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
const card = (page, index) => page.locator(`#preview .card[data-action-index="${index}"]`);
const label = ref => ref.locator(':scope > div:last-child');
const unchanged = async page => {
  assert.equal(await page.evaluate(() => JSON.stringify(window.preview.data) === window.before), true);
  assert.deepEqual(await page.locator('#preview .card[data-action-index]').evaluateAll(nodes => nodes.map(node => +node.dataset.actionIndex)), Array.from({length: fixtureManifest.actionCount}, (_, i) => i));
};
const cases = [
  ['original-v2/unnamed-output-has-label-and-exact-navigation', async (page, record) => {
    const ref = card(page, 3).locator('.sp-variable-value');
    record.labels = await ref.allTextContents();
    record.href = await ref.getAttribute('href');
    const uuid = await page.evaluate(() => window.original.WFWorkflowActions[2].WFWorkflowActionParameters.UUID);
    assert.equal(await label(ref).textContent(), 'Action Output');
    assert.equal(record.href, '#action-' + uuid);
    await ref.click();
    record.focusIndex = await page.evaluate(() => document.activeElement.getAttribute('data-action-index'));
    assert.equal(record.focusIndex, '2');
    await unchanged(page);
  }],
  ['original-v2/conditional-discriminator-keeps-named-reference', async (page, record) => {
    const conditional = card(page, 4);
    record.text = await conditional.innerText();
    record.raw = await conditional.locator('.sp-raw-value').allTextContents();
    assert.equal(record.raw.length, 0);
    assert.deepEqual(await conditional.locator('.sp-variable-value > div:last-child').allTextContents(), ['step']);
    await unchanged(page);
    await page.screenshot({path: resolve(output, 'current-v2-carriers.png'), fullPage: true});
  }],
  ['control/authored-output-name-and-missing-source-label', async (page, record) => {
    const name = 'CurrentDate <b>שלום</b> 👋';
    await page.evaluate(name => {
      const value=structuredClone(window.original);
      value.WFWorkflowActions[3].WFWorkflowActionParameters.WFInput.Value.OutputName=name;
      window.replace(value);window.controlBefore=JSON.stringify(value);
    }, name);
    const ref = card(page, 3).locator('.sp-variable-value');
    assert.equal(await label(ref).textContent(), name);
    assert.equal(await ref.locator('b,img,script').count(), 0);
    assert.equal(await page.evaluate(() => JSON.stringify(window.preview.data)===window.controlBefore), true);
    await page.evaluate(() => {
      const value=structuredClone(window.original);
      delete value.WFWorkflowActions[3].WFWorkflowActionParameters.WFInput.Value.OutputUUID;
      window.replace(value);window.controlBefore=JSON.stringify(value);
    });
    assert.equal(await label(card(page, 3).locator('.sp-variable-value')).textContent(), 'Action Output');
    assert.equal(await card(page, 3).locator('.sp-variable-value').getAttribute('href'), null);
    assert.equal(await page.evaluate(() => JSON.stringify(window.preview.data)===window.controlBefore), true);
    record.authoredName = name;record.missingSourceLabel = 'Action Output';
  }],
  ['control/unknown-wrapper-fields-stay-raw-and-legacy-wrapper-remains', async (page, record) => {
    record.opaque = [];
    const mutations = [
      ['wrong-discriminator', value => {value.Type='ActionOutput';}],
      ['null-discriminator', value => {value.Type=null;}],
      ['extra-wrapper-field', value => {value.FutureField='keep <b>literal</b> שלום';}],
      ['unknown-inner-wrapper', value => {value.Variable.WFSerializationType='example.synthetic.FutureEnvelope';}],
      ['unknown-inner-field', value => {value.Variable.Value.FutureField={retain:true};}],
    ];
    const original = await page.evaluate(() => window.original.WFWorkflowActions[4].WFWorkflowActionParameters.WFInput);
    for (const [name, mutate] of mutations) {
      const carrier=structuredClone(original);mutate(carrier);
      await page.evaluate(carrier => {const value=structuredClone(window.original);value.WFWorkflowActions[4].WFWorkflowActionParameters.WFInput=carrier;window.replace(value);window.controlBefore=JSON.stringify(value);}, carrier);
      const text=await card(page,4).locator('.sp-raw-value').textContent();
      assert.deepEqual(JSON.parse(text), carrier);
      assert.equal(await card(page,4).locator('.sp-variable-value').count(),0);
      assert.equal(await page.evaluate(() => JSON.stringify(window.preview.data)===window.controlBefore),true);
      record.opaque.push({name,rawSHA256:sha(Buffer.from(text))});
    }
    const oldCarrier=structuredClone(original);delete oldCarrier.Type;
    await page.evaluate(carrier=>{const value=structuredClone(window.original);value.WFWorkflowActions[4].WFWorkflowActionParameters.WFInput=carrier;window.replace(value);window.controlBefore=JSON.stringify(value);},oldCarrier);
    assert.equal(await card(page,4).locator('.sp-raw-value').count(),0);
    assert.deepEqual(await card(page,4).locator('.sp-variable-value > div:last-child').allTextContents(),['step']);
    assert.equal(await page.evaluate(()=>JSON.stringify(window.preview.data)===window.controlBefore),true);
  }],
];
const selected=process.env.PREVIEW_CASES ? JSON.parse(process.env.PREVIEW_CASES) : cases.map(([name])=>name);
assert.ok(selected.length && new Set(selected).size===selected.length && selected.every(name=>cases.some(([candidate])=>candidate===name)));
result.selectedCases=selected;
let browser;
try {
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
  result.browserVersion=browser.version();
  for (const [name,run] of cases.filter(([name])=>selected.includes(name))) {
    const record={name,startedUTC:new Date().toISOString(),status:'INCOMPLETE'};result.cases.push(record);
    const context=await browser.newContext({viewport:{width:900,height:900}});const page=await context.newPage();page.setDefaultTimeout(5000);
    page.on('pageerror',error=>result.pageErrors.push({case:name,message:error.message}));
    try {await page.goto(url);await page.waitForFunction(()=>window.ready);await run(page,record);record.status='PASS';}
    catch(error){record.status='FAIL';record.error=error.stack;}
    finally {record.completedUTC=new Date().toISOString();await context.close();}
  }
  result.status=result.cases.every(item=>item.status==='PASS')&&!result.pageErrors.length?'PASS':'FAIL';
} catch(error) {result.status='FAIL';result.error=error.stack;}
finally {
  if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
  assert.equal(sha(readFileSync(resolve(distribution,'dist/main.mjs'))),result.bundleSHA256);
  assert.equal(sha(readFileSync(resolve(distribution,'dist/main.css'))),result.styleSHA256);
  assert.equal(sha(readFileSync(resolve(root,'test/fixtures/current-v2-carriers.shortcut'))),fixtureManifest.shortcutSHA256);
  result.completedUTC=new Date().toISOString();
  await writeFile(resolve(output,'result.original.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({status:result.status,cases:result.cases.map(({name,status})=>({name,status})),pageErrors:result.pageErrors,resultSHA256:sha(readFileSync(resolve(output,'result.original.json')))}));
  if(result.status!=='PASS')process.exitCode=1;
}
