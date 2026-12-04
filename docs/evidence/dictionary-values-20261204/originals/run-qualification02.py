#!/usr/bin/env python3
"""Retain exact command streams for the isolated renderer successor."""
import datetime
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path('/workspace/scratch/829c3c5d0c51/preview-dictionary-values-67096aab')
BASE = Path('/workspace/scratch/829c3c5d0c51/preview-shortcut-supplementary')
OUT = Path('/workspace/scratch/829c3c5d0c51/preview-nested-value-evidence/qualification02')
NODE = '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/bin/node'

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

OUT.mkdir()
receipt = {'schema': 'preview-dictionary-qualification/1', 'startedAt': now(), 'status': 'INCOMPLETE', 'commands': [],
           'sourceRoot': str(ROOT), 'baselineRoot': str(BASE), 'driverSHA256': sha(Path(__file__)),
           'inputs': {name: sha(ROOT / name) for name in ['src/render.ts', 'src/dictionary-value.ts', 'test/browser-dictionary-values.mjs', 'presentation/presentation.json', 'presentation/presentation-receipt.json']}}

def run(name, argv, environment=None):
    env = os.environ.copy()
    env['PATH'] = str(Path(NODE).parent) + os.pathsep + env.get('PATH', '')
    if environment:
        env.update(environment)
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
    assert subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=BASE, text=True).strip() == 'd6b4dae19ce7ec5c9bddf2f55beab3196d5ec5d0'
    assert subprocess.check_output(['git', 'status', '--porcelain'], cwd=BASE, text=True) == ''
    assert subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip() == 'd6b4dae19ce7ec5c9bddf2f55beab3196d5ec5d0'
    assert receipt['inputs']['src/render.ts'] == 'ee5342fc451732fc614820ea924396b3c9f6dee37e80166a9670ace66f5226ef'
    assert receipt['inputs']['src/dictionary-value.ts'] == 'bb817db3aa423496ca6f0cc691c7426559d853f79f823a992c420f27ff76b7a5'
    assert receipt['inputs']['test/browser-dictionary-values.mjs'] == '12007b879f51d81a3083a4cd1bc5740ecf920c7dbd09dee4d3dfd2adef20ea55'
    assert run('typescript', [NODE, 'node_modules/typescript/bin/tsc', '--noEmit']) == 0
    assert run('production-build', [NODE, 'node_modules/vite/bin/vite.js', 'build']) == 0
    assert run('shared-presentation', [NODE, 'scripts/export-presentation.mjs', str(OUT / 'presentation')]) == 0
    receipt['sharedPresentationByteExact'] = all((OUT / 'presentation' / name).read_bytes() == (ROOT / 'presentation' / name).read_bytes() for name in ['presentation.json', 'presentation-receipt.json'])
    assert receipt['sharedPresentationByteExact']
    outputs = {}
    for name, source in [('baseline-browser', BASE), ('candidate-browser', ROOT)]:
        code = run(name, [NODE, str(ROOT / 'test/browser-dictionary-values.mjs')], {'PREVIEW_TEST_ROOT': str(source), 'PREVIEW_TEST_OUTPUT': str(OUT / name), 'CHROMIUM_EXECUTABLE': '/tmp/chromium'})
        result_path = OUT / name / 'result.original.json'
        result = json.loads(result_path.read_text())
        outputs[name] = {'status': result['status'], 'exitCode': code, 'resultSHA256': sha(result_path),
                         'cases': [{'id': case['id'], 'status': case['status']} for case in result['cases']],
                         'sourceBytesPreserved': result['sourceBytesPreserved']}
    receipt['browserResults'] = outputs
    assert outputs['baseline-browser']['exitCode'] == 1
    assert outputs['candidate-browser']['exitCode'] == 0
    assert [c['id'] for c in outputs['baseline-browser']['cases']] == [c['id'] for c in outputs['candidate-browser']['cases']]
    assert len(outputs['candidate-browser']['cases']) == 8
    assert all(c['status'] == 'PASS' for c in outputs['candidate-browser']['cases'])
    assert all(c['status'] == ('PASS' if c['id'] == 'dictionary-values/legacy-double-wrapper' else 'FAIL') for c in outputs['baseline-browser']['cases'])
    assert all(value['sourceBytesPreserved'] for value in outputs.values())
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
