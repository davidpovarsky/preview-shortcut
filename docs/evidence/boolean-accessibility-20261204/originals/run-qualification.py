#!/usr/bin/env python3
"""One bounded comparison of real Boolean accessibility, retaining original streams."""
import datetime
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path('/workspace/scratch/829c3c5d0c51/preview-boolean-accessibility-67096aab')
BASE = Path('/workspace/scratch/829c3c5d0c51/preview-boolean-baseline-67096aab')
OUT = Path('/workspace/scratch/829c3c5d0c51/preview-boolean-evidence/qualification01')
NODE = '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node'
PIN = 'd95be6a4dbbf9674344e61aa4e1ed1eb86a967cb'
SOURCE = 'src/value.ts'
TEST = 'test/browser-boolean-accessibility.mjs'
SOURCE_SHA = 'fa026873997eb1e5a048cfb92b579c15bba9e04a32c511e845f1397e83fd4e10'
TEST_SHA = '916be514202746a6f3a17d64eeaa766d0955b4255938b0e4dda24b90afbccb32'

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def git(root, *args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

OUT.mkdir()
receipt = {'schema': 'preview-boolean-accessibility-qualification/1', 'startedAt': now(), 'status': 'INCOMPLETE',
           'commands': [], 'driverSHA256': sha(Path(__file__)), 'sourceRoot': str(ROOT), 'baselineRoot': str(BASE),
           'inputs': {name: sha(ROOT / name) for name in [SOURCE, TEST, 'src/actions/list.ts', 'src/render.ts', 'src/dictionary-value.ts', 'src/token-string.ts', 'src/style.css', 'presentation/presentation.json', 'presentation/presentation-receipt.json']}}

def run(name, argv, environment=None):
    env = os.environ.copy()
    env['PATH'] = str(Path(NODE).parent) + os.pathsep + env.get('PATH', '')
    env.update(environment or {})
    item = {'name': name, 'argv': argv, 'cwd': str(ROOT), 'startedAt': now(), 'environmentOverrides': environment or {}}
    try:
        completed = subprocess.run(argv, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90)
        stdout, stderr, code = completed.stdout, completed.stderr, completed.returncode
    except subprocess.TimeoutExpired as error:
        stdout, stderr, code = error.stdout or b'', error.stderr or b'', 124
        item['timeoutSeconds'] = 90
    (OUT / (name + '.stdout.original.txt')).write_bytes(stdout)
    (OUT / (name + '.stderr.original.txt')).write_bytes(stderr)
    item.update({'finishedAt': now(), 'exitCode': code, 'stdoutSHA256': hashlib.sha256(stdout).hexdigest(), 'stderrSHA256': hashlib.sha256(stderr).hexdigest()})
    receipt['commands'].append(item)
    print(json.dumps({'command': name, 'exitCode': code}), flush=True)
    return code

try:
    assert git(BASE, 'rev-parse', 'HEAD') == PIN
    assert git(BASE, 'status', '--porcelain') == ''
    assert git(ROOT, 'rev-parse', 'HEAD') == PIN
    assert receipt['inputs'][SOURCE] == SOURCE_SHA
    assert receipt['inputs'][TEST] == TEST_SHA
    assert sha(BASE / SOURCE) == '65d534ad485f957c9004eab017bcfff38a0424304d85860e46d28ee3530eeae1'
    assert git(ROOT, 'diff', '--name-only') == SOURCE
    assert git(ROOT, 'ls-files', '--others', '--exclude-standard') == TEST
    for name in receipt['inputs']:
        if name not in [SOURCE, TEST]:
            assert (ROOT / name).read_bytes() == (BASE / name).read_bytes(), name
    assert run('typescript', [NODE, 'node_modules/typescript/bin/tsc', '--noEmit']) == 0
    assert run('production-build', [NODE, 'node_modules/vite/bin/vite.js', 'build']) == 0
    assert run('shared-presentation', [NODE, 'scripts/export-presentation.mjs', str(OUT / 'presentation')]) == 0
    receipt['sharedPresentationByteExact'] = all((OUT / 'presentation' / name).read_bytes() == (ROOT / 'presentation' / name).read_bytes() for name in ['presentation.json', 'presentation-receipt.json'])
    assert receipt['sharedPresentationByteExact']
    outputs = {}
    for name, source in [('baseline-browser', BASE), ('candidate-browser', ROOT)]:
        code = run(name, [NODE, str(ROOT / TEST)], {'PREVIEW_SOURCE': str(source), 'PREVIEW_EVIDENCE': str(OUT / name), 'CHROMIUM_EXECUTABLE': '/tmp/chromium'})
        path = OUT / name / 'result.original.json'
        result = json.loads(path.read_bytes())
        outputs[name] = {'status': result['status'], 'exitCode': code, 'resultSHA256': sha(path),
                         'cases': [{'id': case['id'], 'status': case['status']} for case in result['cases']],
                         'sourceBytesPreserved': result['sourceBytesPreserved'], 'pageErrors': result['pageErrors']}
    receipt['browserResults'] = outputs
    assert outputs['baseline-browser']['exitCode'] == 1
    assert outputs['candidate-browser']['exitCode'] == 0
    assert [case['id'] for case in outputs['baseline-browser']['cases']] == [case['id'] for case in outputs['candidate-browser']['cases']]
    assert len(outputs['candidate-browser']['cases']) == 5
    assert all(case['status'] == 'PASS' for case in outputs['candidate-browser']['cases'])
    assert all(case['status'] == ('PASS' if case['id'] == 'boolean-accessibility/nonboolean-values-remain-text' else 'FAIL') for case in outputs['baseline-browser']['cases'])
    assert all(value['sourceBytesPreserved'] and not value['pageErrors'] for value in outputs.values())
    image_name = 'dictionary-true-false.png'
    receipt['visualBytesUnchanged'] = (OUT / 'baseline-browser' / image_name).read_bytes() == (OUT / 'candidate-browser' / image_name).read_bytes()
    receipt['screenshotSHA256'] = sha(OUT / 'candidate-browser' / image_name)
    assert receipt['visualBytesUnchanged']
    receipt['status'] = 'PASS_BOUNDED_RENDERER_QUALIFICATION'
except Exception as error:
    receipt['status'] = 'FAIL'
    receipt['error'] = f'{type(error).__name__}: {error}'
finally:
    receipt['inputsAfter'] = {name: sha(ROOT / name) for name in receipt['inputs']}
    receipt['sourceBytesPreserved'] = receipt['inputsAfter'] == receipt['inputs']
    if not receipt['sourceBytesPreserved']:
        receipt['status'] = 'FAIL_SOURCE_MUTATED'
    receipt['finishedAt'] = now()
    receipt['exitCode'] = 0 if receipt['status'] == 'PASS_BOUNDED_RENDERER_QUALIFICATION' else 1
    (OUT / 'result.original.json').write_text(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps({'status': receipt['status'], 'exitCode': receipt['exitCode'], 'path': str(OUT / 'result.original.json')}), flush=True)
    sys.exit(receipt['exitCode'])
