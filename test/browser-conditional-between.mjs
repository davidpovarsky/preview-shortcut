import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Opt-in regression using six hand-authored synthetic wire documents.
// Their numeric keys/code derive from retained compiler sources; no native-capture claim.
const root = resolve(process.env.PREVIEW_SOURCE ?? process.cwd());
const output = resolve(process.env.PREVIEW_EVIDENCE ?? await mkdtemp(resolve(tmpdir(), 'preview-conditional-between-')));
const fixturePath = process.env.PREVIEW_CONDITIONAL_FIXTURES;
const fixtureSHA = '441b7f4bfaa243659f615182c5da8e5a066008e431c16186674930911ce18857';
const defaultFixturesJSON = "{\n  \"schema\": \"preview-conditional-between-original-fixtures/1\",\n  \"cases\": [\n    {\n      \"id\": \"legacy-between-numbers\",\n      \"provenance\": \"Hand-authored synthetic wire document. Numeric field names and code1003 derive from the complete current compiler sources; the rich attachment case uses the existing renderer reference codec. No compiler invocation, native capture, or actual compiled-output claim.\",\n      \"document\": {\n        \"WFWorkflowClientVersion\": \"2605.0.5\",\n        \"WFWorkflowMinimumClientVersion\": 900,\n        \"WFWorkflowHasShortcutInputVariables\": false,\n        \"WFWorkflowHasOutputFallback\": false,\n        \"WFWorkflowImportQuestions\": [],\n        \"WFWorkflowTypes\": [],\n        \"WFWorkflowInputContentItemClasses\": [],\n        \"WFWorkflowActions\": [\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.number\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"f318ec96-d012-5e27-a524-e8df82cfecd3\",\n              \"WFNumberActionNumber\": 7\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"094ebda0-d004-5de4-8101-4b61190afa1e\",\n              \"GroupingIdentifier\": \"9dbb8fd9-b0df-5f08-8f6d-4e26c882dc39\",\n              \"WFControlFlowMode\": 0,\n              \"WFCondition\": 1003,\n              \"WFInput\": {\n                \"Type\": \"Variable\",\n                \"Variable\": {\n                  \"Value\": {\n                    \"Type\": \"ActionOutput\",\n                    \"OutputUUID\": \"f318ec96-d012-5e27-a524-e8df82cfecd3\",\n                    \"OutputName\": \"source number\"\n                  },\n                  \"WFSerializationType\": \"WFTextTokenAttachment\"\n                }\n              },\n              \"WFNumberValue\": 10,\n              \"WFAnotherNumber\": 20,\n              \"WFConditionalLegacyComparisonBehavior\": true\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"8d438f7a-f3a0-50c8-af9f-629ee2964529\"\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"8860e023-a5c7-5acf-94c9-1d2e36c38bb0\",\n              \"GroupingIdentifier\": \"9dbb8fd9-b0df-5f08-8f6d-4e26c882dc39\",\n              \"WFControlFlowMode\": 2\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"6427cdc9-e908-5a40-8782-e45032ceef5d\"\n            }\n          }\n        ]\n      },\n      \"expectedRows\": [\n        {\n          \"actionIndex\": 1,\n          \"rowIndex\": 0,\n          \"expectedOperands\": [\n            \"10\",\n            \"20\"\n          ]\n        }\n      ],\n      \"screenshotActionIndex\": 1,\n      \"screenshot\": \"legacy-between.png\"\n    },\n    {\n      \"id\": \"compound-between-numbers\",\n      \"provenance\": \"Hand-authored synthetic wire document. Numeric field names and code1003 derive from the complete current compiler sources; the rich attachment case uses the existing renderer reference codec. No compiler invocation, native capture, or actual compiled-output claim.\",\n      \"document\": {\n        \"WFWorkflowClientVersion\": \"2605.0.5\",\n        \"WFWorkflowMinimumClientVersion\": 900,\n        \"WFWorkflowHasShortcutInputVariables\": false,\n        \"WFWorkflowHasOutputFallback\": false,\n        \"WFWorkflowImportQuestions\": [],\n        \"WFWorkflowTypes\": [],\n        \"WFWorkflowInputContentItemClasses\": [],\n        \"WFWorkflowActions\": [\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.number\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"892319c1-8e45-55ac-a559-b2696c0657c6\",\n              \"WFNumberActionNumber\": 7\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"1577531c-a7dc-5aaa-9188-62ae0d122140\",\n              \"GroupingIdentifier\": \"a37a94b9-4231-58a4-8113-466bbe8f67d3\",\n              \"WFControlFlowMode\": 0,\n              \"WFConditions\": {\n                \"Value\": {\n                  \"WFActionParameterFilterPrefix\": 1,\n                  \"WFActionParameterFilterTemplates\": [\n                    {\n                      \"WFCondition\": 1003,\n                      \"WFInput\": {\n                        \"Type\": \"Variable\",\n                        \"Variable\": {\n                          \"Value\": {\n                            \"Type\": \"ActionOutput\",\n                            \"OutputUUID\": \"892319c1-8e45-55ac-a559-b2696c0657c6\",\n                            \"OutputName\": \"source number\"\n                          },\n                          \"WFSerializationType\": \"WFTextTokenAttachment\"\n                        }\n                      },\n                      \"WFNumberValue\": 3,\n                      \"WFAnotherNumber\": 9\n                    },\n                    {\n                      \"WFCondition\": 2,\n                      \"WFInput\": {\n                        \"Type\": \"Variable\",\n                        \"Variable\": {\n                          \"Value\": {\n                            \"Type\": \"ActionOutput\",\n                            \"OutputUUID\": \"892319c1-8e45-55ac-a559-b2696c0657c6\",\n                            \"OutputName\": \"source number\"\n                          },\n                          \"WFSerializationType\": \"WFTextTokenAttachment\"\n                        }\n                      },\n                      \"WFNumberValue\": 5\n                    }\n                  ]\n                },\n                \"WFSerializationType\": \"WFContentPredicateTableTemplate\"\n              }\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"c9dfff7b-6721-5a7a-b911-a089576b62bd\"\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"ae7f2d03-1d29-5943-834b-0f6a24da5ec3\",\n              \"GroupingIdentifier\": \"a37a94b9-4231-58a4-8113-466bbe8f67d3\",\n              \"WFControlFlowMode\": 2\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"1a37dcc3-620b-5385-a13e-9e058fd305a1\"\n            }\n          }\n        ]\n      },\n      \"expectedRows\": [\n        {\n          \"actionIndex\": 1,\n          \"rowIndex\": 0,\n          \"expectedOperands\": [\n            \"3\",\n            \"9\"\n          ]\n        },\n        {\n          \"actionIndex\": 1,\n          \"rowIndex\": 1,\n          \"expectedOperands\": [\n            \"5\"\n          ]\n        }\n      ],\n      \"screenshotActionIndex\": 1,\n      \"screenshot\": \"compound-between.png\"\n    },\n    {\n      \"id\": \"between-upper-zero\",\n      \"provenance\": \"Hand-authored synthetic wire document. Numeric field names and code1003 derive from the complete current compiler sources; the rich attachment case uses the existing renderer reference codec. No compiler invocation, native capture, or actual compiled-output claim.\",\n      \"document\": {\n        \"WFWorkflowClientVersion\": \"2605.0.5\",\n        \"WFWorkflowMinimumClientVersion\": 900,\n        \"WFWorkflowHasShortcutInputVariables\": false,\n        \"WFWorkflowHasOutputFallback\": false,\n        \"WFWorkflowImportQuestions\": [],\n        \"WFWorkflowTypes\": [],\n        \"WFWorkflowInputContentItemClasses\": [],\n        \"WFWorkflowActions\": [\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.number\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"3e857e35-d884-5996-8e39-52aa71df6c4b\",\n              \"WFNumberActionNumber\": 7\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"1dae025b-e484-57f2-b2b5-dd7cad32ab56\",\n              \"GroupingIdentifier\": \"356b3447-6722-55c1-9a9c-428ec2d0b98f\",\n              \"WFControlFlowMode\": 0,\n              \"WFCondition\": 1003,\n              \"WFInput\": {\n                \"Type\": \"Variable\",\n                \"Variable\": {\n                  \"Value\": {\n                    \"Type\": \"ActionOutput\",\n                    \"OutputUUID\": \"3e857e35-d884-5996-8e39-52aa71df6c4b\",\n                    \"OutputName\": \"source number\"\n                  },\n                  \"WFSerializationType\": \"WFTextTokenAttachment\"\n                }\n              },\n              \"WFNumberValue\": -5,\n              \"WFAnotherNumber\": 0,\n              \"WFConditionalLegacyComparisonBehavior\": true\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"479c49cc-7c71-5b8a-9c9f-87e7d3db6cbd\"\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"8b093ec9-b772-5a91-800f-7083de71210b\",\n              \"GroupingIdentifier\": \"356b3447-6722-55c1-9a9c-428ec2d0b98f\",\n              \"WFControlFlowMode\": 2\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"7131bc23-052d-590f-9422-aac257ed10fc\"\n            }\n          }\n        ]\n      },\n      \"expectedRows\": [\n        {\n          \"actionIndex\": 1,\n          \"rowIndex\": 0,\n          \"expectedOperands\": [\n            \"-5\",\n            \"0\"\n          ]\n        }\n      ],\n      \"screenshotActionIndex\": 1\n    },\n    {\n      \"id\": \"between-upper-reference\",\n      \"provenance\": \"Hand-authored synthetic wire document. Numeric field names and code1003 derive from the complete current compiler sources; the rich attachment case uses the existing renderer reference codec. No compiler invocation, native capture, or actual compiled-output claim.\",\n      \"document\": {\n        \"WFWorkflowClientVersion\": \"2605.0.5\",\n        \"WFWorkflowMinimumClientVersion\": 900,\n        \"WFWorkflowHasShortcutInputVariables\": false,\n        \"WFWorkflowHasOutputFallback\": false,\n        \"WFWorkflowImportQuestions\": [],\n        \"WFWorkflowTypes\": [],\n        \"WFWorkflowInputContentItemClasses\": [],\n        \"WFWorkflowActions\": [\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.number\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"887a798a-14b8-5106-8a7b-d71ddb4c2afc\",\n              \"WFNumberActionNumber\": 7\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"e825d8b8-8fff-56c0-9b34-f0b236625b40\",\n              \"GroupingIdentifier\": \"99d465be-7242-5186-b239-c13f32916312\",\n              \"WFControlFlowMode\": 0,\n              \"WFCondition\": 1003,\n              \"WFInput\": {\n                \"Type\": \"Variable\",\n                \"Variable\": {\n                  \"Value\": {\n                    \"Type\": \"ActionOutput\",\n                    \"OutputUUID\": \"887a798a-14b8-5106-8a7b-d71ddb4c2afc\",\n                    \"OutputName\": \"source number\"\n                  },\n                  \"WFSerializationType\": \"WFTextTokenAttachment\"\n                }\n              },\n              \"WFNumberValue\": 2,\n              \"WFAnotherNumber\": {\n                \"Value\": {\n                  \"Type\": \"ActionOutput\",\n                  \"OutputUUID\": \"887a798a-14b8-5106-8a7b-d71ddb4c2afc\",\n                  \"OutputName\": \"Upper limit — גבול\"\n                },\n                \"WFSerializationType\": \"WFTextTokenAttachment\"\n              },\n              \"WFConditionalLegacyComparisonBehavior\": true\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"39a5bdf6-4634-597f-9fcf-65ee0e604163\"\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"051e4c42-70c2-54a0-94f6-904e0eeed21b\",\n              \"GroupingIdentifier\": \"99d465be-7242-5186-b239-c13f32916312\",\n              \"WFControlFlowMode\": 2\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"687c83f3-c70e-5a83-b44d-6bdd4ec6bd92\"\n            }\n          }\n        ]\n      },\n      \"expectedRows\": [\n        {\n          \"actionIndex\": 1,\n          \"rowIndex\": 0,\n          \"expectedOperands\": [\n            \"2\",\n            \"Upper limit — גבול\"\n          ]\n        }\n      ],\n      \"screenshotActionIndex\": 1\n    },\n    {\n      \"id\": \"single-bound-zero-control\",\n      \"provenance\": \"Hand-authored synthetic wire document. Numeric field names and code1003 derive from the complete current compiler sources; the rich attachment case uses the existing renderer reference codec. No compiler invocation, native capture, or actual compiled-output claim.\",\n      \"document\": {\n        \"WFWorkflowClientVersion\": \"2605.0.5\",\n        \"WFWorkflowMinimumClientVersion\": 900,\n        \"WFWorkflowHasShortcutInputVariables\": false,\n        \"WFWorkflowHasOutputFallback\": false,\n        \"WFWorkflowImportQuestions\": [],\n        \"WFWorkflowTypes\": [],\n        \"WFWorkflowInputContentItemClasses\": [],\n        \"WFWorkflowActions\": [\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.number\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"4c1da157-b5c4-54e6-92cb-843b9fc4beb4\",\n              \"WFNumberActionNumber\": 7\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"d5b9ce96-74ae-589b-a728-ee7884cae1a6\",\n              \"GroupingIdentifier\": \"8392e2bc-f5bd-5086-8d52-5828bdc97125\",\n              \"WFControlFlowMode\": 0,\n              \"WFCondition\": 2,\n              \"WFInput\": {\n                \"Type\": \"Variable\",\n                \"Variable\": {\n                  \"Value\": {\n                    \"Type\": \"ActionOutput\",\n                    \"OutputUUID\": \"4c1da157-b5c4-54e6-92cb-843b9fc4beb4\",\n                    \"OutputName\": \"source number\"\n                  },\n                  \"WFSerializationType\": \"WFTextTokenAttachment\"\n                }\n              },\n              \"WFNumberValue\": 0,\n              \"WFConditionalLegacyComparisonBehavior\": true\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"f0be0869-4926-570d-ad9a-a77a634cbfdb\"\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"ed64b351-5888-57c1-81a6-7f2c612e8559\",\n              \"GroupingIdentifier\": \"8392e2bc-f5bd-5086-8d52-5828bdc97125\",\n              \"WFControlFlowMode\": 2\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"6fa11849-3fe2-5fbc-a10a-00861364ecb4\"\n            }\n          }\n        ]\n      },\n      \"expectedRows\": [\n        {\n          \"actionIndex\": 1,\n          \"rowIndex\": 0,\n          \"expectedOperands\": [\n            \"0\"\n          ]\n        }\n      ],\n      \"screenshotActionIndex\": 1,\n      \"screenshot\": \"single-bound-control.png\"\n    },\n    {\n      \"id\": \"between-missing-upper-control\",\n      \"provenance\": \"Hand-authored synthetic wire document. Numeric field names and code1003 derive from the complete current compiler sources; the rich attachment case uses the existing renderer reference codec. No compiler invocation, native capture, or actual compiled-output claim.\",\n      \"document\": {\n        \"WFWorkflowClientVersion\": \"2605.0.5\",\n        \"WFWorkflowMinimumClientVersion\": 900,\n        \"WFWorkflowHasShortcutInputVariables\": false,\n        \"WFWorkflowHasOutputFallback\": false,\n        \"WFWorkflowImportQuestions\": [],\n        \"WFWorkflowTypes\": [],\n        \"WFWorkflowInputContentItemClasses\": [],\n        \"WFWorkflowActions\": [\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.number\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"a8e46b1a-10f1-5645-8219-17ace6c0976d\",\n              \"WFNumberActionNumber\": 7\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"94cdda99-baf1-5b24-8feb-cbe21cc3ee01\",\n              \"GroupingIdentifier\": \"65aff351-4201-51bd-8141-1f962a0cb88f\",\n              \"WFControlFlowMode\": 0,\n              \"WFCondition\": 1003,\n              \"WFInput\": {\n                \"Type\": \"Variable\",\n                \"Variable\": {\n                  \"Value\": {\n                    \"Type\": \"ActionOutput\",\n                    \"OutputUUID\": \"a8e46b1a-10f1-5645-8219-17ace6c0976d\",\n                    \"OutputName\": \"source number\"\n                  },\n                  \"WFSerializationType\": \"WFTextTokenAttachment\"\n                }\n              },\n              \"WFNumberValue\": 4,\n              \"WFConditionalLegacyComparisonBehavior\": true\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"910af4b5-651c-59d9-89bd-c4c18e189b84\"\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.conditional\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"889445ec-95e6-5342-859b-de2cc5fce535\",\n              \"GroupingIdentifier\": \"65aff351-4201-51bd-8141-1f962a0cb88f\",\n              \"WFControlFlowMode\": 2\n            }\n          },\n          {\n            \"WFWorkflowActionIdentifier\": \"is.workflow.actions.nothing\",\n            \"WFWorkflowActionParameters\": {\n              \"UUID\": \"83598fbb-3cc1-5dc2-81b3-269018d39946\"\n            }\n          }\n        ]\n      },\n      \"expectedRows\": [\n        {\n          \"actionIndex\": 1,\n          \"rowIndex\": 0,\n          \"expectedOperands\": [\n            \"4\"\n          ]\n        }\n      ],\n      \"screenshotActionIndex\": 1\n    }\n  ]\n}\n";
const fixtureBytes = () => fixturePath ? readFileSync(fixturePath) : Buffer.from(defaultFixturesJSON);
const expectedIDs = ["legacy-between-numbers", "compound-between-numbers", "between-upper-zero", "between-upper-reference", "single-bound-zero-control", "between-missing-upper-control"];
const executable = process.env.CHROMIUM_EXECUTABLE ?? '/tmp/chromium';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const inputs = () => Object.fromEntries(git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
    .split('\0').filter(Boolean).sort().map(path => [path, sha(readFileSync(resolve(root, path)))]));
await mkdir(output, {recursive: true});
const result = {schema: 'preview-conditional-between-browser/1', startedUTC: new Date().toISOString(),
    caseIDs: [], cases: [], pageErrors: [], cleanupErrors: [], status: 'INCOMPLETE'};
let server, browser, cacheDir;
try {
    result.sourceCommit = git('rev-parse', 'HEAD'); result.sourceTree = git('rev-parse', 'HEAD^{tree}');
    result.sourceStatus = git('status', '--porcelain'); result.inputsBefore = inputs();
    result.testSHA256 = sha(readFileSync(fileURLToPath(import.meta.url)));
    assert.equal(sha(Buffer.from(defaultFixturesJSON)), fixtureSHA);
    result.fixtureSHA256 = sha(fixtureBytes());
    assert.equal(result.fixtureSHA256, fixtureSHA);
    const fixtures = JSON.parse(fixtureBytes().toString('utf8'));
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
    cacheDir = await mkdtemp(resolve(tmpdir(), 'preview-conditional-between-vite-'));
    server = await createServer({root, cacheDir, configFile: false, logLevel: 'error',
        resolve: {alias: {'~': resolve(root, 'src')}},
        plugins: [{name: 'conditional-between-regression-host', configureServer(instance) {
            instance.middlewares.use((request, response, next) => {
                if (request.url !== '/__conditional_between_regression') return next();
                response.writeHead(200, {'Content-Type': 'text/html'});
                response.end('<!doctype html><html><body><div id="conditional-between-host" style="position:relative;width:900px;min-height:900px"></div></body></html>');
            });
        }}], server: {host: '127.0.0.1', port: 0, fs: {allow: [root, realpathSync(resolve(root, 'node_modules')), cacheDir]}}});
    await server.listen();
    browser = await chromium.launch({executablePath: executable, headless: true});
    result.browserVersion = browser.version(); assert.equal(result.browserVersion, '158.0.8127.0');
    const page = await browser.newPage({viewport: {width: 1000, height: 1100}});
    page.setDefaultTimeout(5000); page.on('pageerror', error => result.pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__conditional_between_regression`);
    await page.evaluate(async () => {
        const api = await import('/src/main.ts');
        const {actions} = await import('/src/actions.ts');
        api.clearActionMetadata();
        window.conditionalBetweenRegression = {api, actions, catalogJSON: JSON.stringify(actions),
            instance: null, host: document.querySelector('#conditional-between-host')};
    });
    for (const [index, fixture] of fixtures.cases.entries()) {
        const row = {id: fixture.id, provenance: fixture.provenance, fixture, status: 'INCOMPLETE'};
        result.cases.push(row);
        try {
        const actual = JSON.parse(await page.evaluate(documentJSON => {
            const data = JSON.parse(documentJSON), state = window.conditionalBetweenRegression;
            const host = document.querySelector('#conditional-between-host');
            const oldRoot = host.querySelector('.sp-container'), oldCards = [...host.querySelectorAll('[data-action-index]')];
            const operation = state.instance ? 'load' : 'constructor';
            if (state.instance) state.instance.load(data);
            else state.instance = new state.api.ShortcutPreview({selector: '#conditional-between-host', data, header: true, meta: true, variables: false});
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
                    return flex ? [...flex.children].map(node => ({text: node.textContent, valueText: node.querySelector("a.sp-variable-value")?.lastElementChild?.textContent ?? node.textContent, className: node.className, html: node.outerHTML, references: [...node.querySelectorAll("a.sp-variable-value")].map(link => ({label: link.lastElementChild?.textContent, href: link.getAttribute("href")}))})) : null;
                }) : [(() => {
                    const flex = card.querySelector('.sp-action-title')?.parentElement;
                    return flex ? [...flex.children].slice(1).map(node => ({text: node.textContent, valueText: node.querySelector("a.sp-variable-value")?.lastElementChild?.textContent ?? node.textContent, className: node.className, html: node.outerHTML, references: [...node.querySelectorAll("a.sp-variable-value")].map(link => ({label: link.lastElementChild?.textContent, href: link.getAttribute("href")}))})) : null;
                })()];
                starts.push({actionIndex, headerTitle: card.querySelector('.sp-action-title')?.textContent ?? null,
                    compoundRowCount: compoundRows.length, rows: rowValues.map((cells, rowIndex) => ({rowIndex, cells,
                        operands: cells ? cells.slice(2).filter(cell => cell.className.split(/\s+/).includes("sp-value")).map(cell => cell.valueText) : null})), html: card.innerHTML});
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
            const target = page.locator(`#conditional-between-host [data-action-index="${fixture.screenshotActionIndex}"]`);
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
                scope: 'Selected actual conditional card only; other row evidence is DOM-based, not simultaneous visibility.'};
        }
        assert.deepEqual(actual.diagnostics, []);
        assert.deepEqual(rows.map(value => value.actualOperands), fixture.expectedRows.map(value => value.expectedOperands));
        for (const expected of fixture.expectedRows) {
            const cells = actual.starts.find(start => start.actionIndex === expected.actionIndex).rows[expected.rowIndex].cells;
            const conjunctions = cells.filter(cell => cell.className.split(/\s+/).includes('sp-action-text')).map(cell => cell.text);
            assert.deepEqual(conjunctions, expected.expectedOperands.length === 2 ? ['and'] : []);
        }
        if (fixture.id === 'between-upper-reference') {
            const cells = actual.starts[0].rows[0].cells;
            assert.deepEqual(cells.at(-1).references, [{label: 'Upper limit — גבול',
                href: '#action-' + actions[0].WFWorkflowActionParameters.UUID}]);
        }
        row.status = 'PASS';
        } catch (error) {row.status = 'FAIL'; row.error = error.stack;}
    }
    assert.deepEqual(result.pageErrors, []); assert.equal(result.cases.length, 6);
    assert.equal(result.cases.reduce((count, row) => count + (row.rows?.length ?? 0), 0), 7);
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
        result.fixtureUnchanged = sha(fixtureBytes()) === result.fixtureSHA256;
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
