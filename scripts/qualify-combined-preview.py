#!/usr/bin/env python3
"""Finite hosted qualification of the committed Preview source and built bundle.

No component driver is edited or selected by a case filter. The committed input
manifest must be bound to the complete reviewed driver set before publication.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import stat
import sys
import time
import traceback

WHOLE_SECONDS = 4500
CHILD_SECONDS = 90
CLEANUP_SECONDS = 8
STREAM_LIMIT = 16 * 1024 * 1024
ARTIFACT_LIMIT = 256 * 1024 * 1024
MAX_DRIVERS = 23
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".github/preview-ci"))
from owned_source_process import WholeBudget, run_owned


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def read_file(path):
    before = path.lstat()
    if not stat.S_ISREG(before.st_mode) or before.st_nlink != 1:
        raise RuntimeError('REGULAR_SINGLE_LINK_FILE:' + str(path))
    with path.open('rb') as stream:
        raw = stream.read(ARTIFACT_LIMIT + 1)
        inside = os.fstat(stream.fileno())
    after = path.lstat()
    fields = lambda value: (value.st_dev, value.st_ino, value.st_mode,
                            value.st_nlink, value.st_size, value.st_mtime_ns,
                            value.st_ctime_ns)
    if fields(before) != fields(inside) or fields(inside) != fields(after):
        raise RuntimeError('UNSTABLE_FILE:' + str(path))
    if len(raw) != after.st_size or len(raw) > ARTIFACT_LIMIT:
        raise RuntimeError('FILE_SIZE:' + str(path))
    return raw


def save(path, value):
    raw = (json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + '\n').encode()
    with path.open('xb') as stream:
        stream.write(raw)
        stream.flush()
        os.fsync(stream.fileno())


def binary_pin(path):
    before = path.lstat()
    if path.resolve(strict=True) != path or not stat.S_ISREG(before.st_mode):
        raise RuntimeError('TOOL_FILE:' + str(path))
    digest = hashlib.sha256()
    size = 0
    with path.open('rb') as stream:
        inside = os.fstat(stream.fileno())
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            size += len(chunk)
            if size > 1024 * 1024 * 1024:
                raise RuntimeError('TOOL_BYTE_LIMIT')
            digest.update(chunk)
    after = path.lstat()
    fields = lambda value: (value.st_dev, value.st_ino, value.st_mode, value.st_nlink,
                            value.st_size, value.st_mtime_ns, value.st_ctime_ns)
    if fields(before) != fields(inside) or fields(inside) != fields(after) or size != after.st_size:
        raise RuntimeError('UNSTABLE_TOOL')
    return {'path': str(path), 'bytes': size, 'sha256': digest.hexdigest()}


class Qualification:
    def __init__(self, source, output, budget):
        self.source = source.resolve(strict=True)
        self.output = output
        self.budget = budget
        self.deadline = budget.deadline
        self.records = []
        self.failures = []
        self.env = dict(os.environ)
        for key in ['PREVIEW_ONLY', 'NODE_OPTIONS', 'PREVIEW_SOURCE',
                    'PREVIEW_EVIDENCE', 'PREVIEW_TEST_ROOT', 'PREVIEW_TEST_OUTPUT',
                    'PLAYWRIGHT_MODULE', 'CHROMIUM_EXECUTABLE']:
            self.env.pop(key, None)
        self.env.update({'CI': 'true', 'NO_COLOR': '1', 'FORCE_COLOR': '0'})

    def run(self, name, argv, seconds=CHILD_SECONDS, env=None, required=True):
        if any(row['name'] == name for row in self.records):
            raise RuntimeError('DUPLICATE_COMMAND:' + name)
        child_env = dict(self.env)
        if env:
            child_env.update(env)
        def monitor():
            for key in ['stdout', 'stderr']:
                path = self.output / (name + '.' + key + '.original')
                if path.exists() and path.stat().st_size > STREAM_LIMIT:
                    raise RuntimeError('STREAM_LIMIT:' + name + ':' + key)
        record = run_owned(argv, cwd=self.source, env=child_env, output=self.output,
                           name=name, budget=self.budget, seconds=seconds, monitor=monitor)
        self.records.append(record)
        monitor()
        closed = (record['cleanup']['parentReaped'] and record['cleanup']['noLiveGroupMembers']
                  and all(record.get(key, {}).get('complete') is True for key in ['stdout', 'stderr']))
        if record['status'] != 'PASS' or not closed:
            self.failures.append(name)
            if record['status'] != 'EXIT_NONZERO' or required or not closed:
                raise RuntimeError('COMMAND_FAILED:' + name)
        return read_file(self.output / (name + '.stdout.original'))

    def snapshot(self, label):
        head = self.run(label + '-head', ['git', 'rev-parse', 'HEAD'], 10).decode().strip()
        tree = self.run(label + '-tree', ['git', 'rev-parse', 'HEAD^{tree}'], 10).decode().strip()
        parents = self.run(label + '-parents', ['git', 'show', '-s', '--format=%P', 'HEAD'], 10).decode().split()
        status = self.run(label + '-status', ['git', 'status', '--porcelain', '--untracked-files=all'], 10)
        if status:
            raise RuntimeError('SOURCE_STATUS_NOT_CLEAN:' + label)
        raw = self.run(label + '-files', ['git', 'ls-tree', '-rz', '--full-tree', 'HEAD'], 10)
        rows = {}
        for item in raw.split(b'\0'):
            if not item:
                continue
            header, path_raw = item.split(b'\t', 1)
            mode, kind, blob = header.decode().split()
            path = path_raw.decode('utf-8')
            if kind != 'blob' or mode not in ['100644', '100755'] or Path(path).is_absolute() or '..' in Path(path).parts:
                raise RuntimeError('SOURCE_MEMBER:' + path)
            file = self.source / path
            if file.resolve(strict=True) != file or path in rows:
                raise RuntimeError('SOURCE_PATH:' + path)
            body = read_file(file)
            actual_blob = hashlib.sha1(b'blob ' + str(len(body)).encode() + b'\0' + body).hexdigest()
            if actual_blob != blob or bool(file.stat().st_mode & 0o111) != (mode == '100755'):
                raise RuntimeError('SOURCE_GIT_BYTES:' + path)
            rows[path] = {'bytes': len(body), 'sha256': sha(body), 'gitBlob': blob, 'mode': mode}
        if not rows or len(rows) > 4096:
            raise RuntimeError('SOURCE_INVENTORY_SIZE')
        result = {'commit': head, 'tree': tree, 'parents': parents, 'files': rows}
        save(self.output / (label + '.original.json'), result)
        return result

    def authenticate(self, manifest, before):
        if manifest['schema'] != 'preview-combined-qualification-input/1' or manifest['bound'] is not True:
            raise RuntimeError('UNBOUND_QUALIFICATION')
        if os.environ.get('GITHUB_REPOSITORY') != 'davidpovarsky/preview-shortcut':
            raise RuntimeError('REPOSITORY')
        if before['commit'] != os.environ.get('GITHUB_SHA') or os.environ.get('GITHUB_REF') != 'refs/heads/' + manifest['branch']:
            raise RuntimeError('ACTUAL_PUSH_SOURCE')
        if os.environ.get('GITHUB_EVENT_NAME') != 'push':
            raise RuntimeError('EXPECTED_PUSH_EVENT')
        actual = sorted(p for p in before['files'] if p.startswith('test/browser-') and p.endswith('.mjs'))
        expected = sorted(manifest['browserDrivers'])
        if actual != expected or not 1 <= len(actual) <= MAX_DRIVERS:
            raise RuntimeError('COMPLETE_BROWSER_DRIVER_INVENTORY')
        units = sorted(p for p in before['files'] if p.startswith('test/') and p.endswith('.test.ts'))
        if units != sorted(manifest['unitTests']):
            raise RuntimeError('COMPLETE_UNIT_INVENTORY')
        for name, row in {**manifest['browserDrivers'], **manifest['unitTests'], **manifest['sourceInputs']}.items():
            if {key: row[key] for key in ['bytes', 'sha256', 'gitBlob', 'mode']} != before['files'][name]:
                raise RuntimeError('REVIEWED_SOURCE_PIN:' + name)
        expected_paths = set(manifest['browserDrivers']) | set(manifest['unitTests']) | set(manifest['sourceInputs']) | set(manifest['qualificationFiles'])
        if expected_paths != set(before['files']):
            raise RuntimeError('COMPLETE_REVIEWED_COMPOSITION_MEMBERSHIP')
        return actual

    def execute(self):
        manifest_path = self.source / '.github/preview-qualification-inputs.json'
        manifest_raw = read_file(manifest_path)
        manifest = json.loads(manifest_raw.decode('utf-8'))
        with (self.output / 'input-manifest.original.json').open('xb') as stream:
            stream.write(manifest_raw)
        before = self.snapshot('source-before')
        drivers = self.authenticate(manifest, before)
        node, npm = shutil.which('node'), shutil.which('npm')
        if not node or not npm:
            raise RuntimeError('NODE_AND_NPM_REQUIRED')
        version = self.run('node-version', [node, '--version'], 10).decode().strip()
        major, minor, _ = map(int, version.lstrip('v').split('.'))
        if major != 22 or minor < 15:
            raise RuntimeError('NODE22_REGISTER_HOOKS_REQUIRED')
        tools = Path(os.environ['RUNNER_TEMP']) / ('preview-tools-' + os.environ['GITHUB_RUN_ID'] + '-' + os.environ['GITHUB_RUN_ATTEMPT'])
        tools.mkdir()
        self.run('install-tools', [npm, 'install', '--prefix', str(tools), '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=true', 'playwright@1.62.1', 'yarn@1.22.22'], 300)
        pw = tools / 'node_modules/playwright'
        self.run('install-project', [node, str(tools / 'node_modules/yarn/bin/yarn.js'), 'install', '--frozen-lockfile', '--ignore-scripts', '--non-interactive', '--production=false'], 300)
        self.run('install-chromium', [node, str(pw / 'cli.js'), 'install', '--with-deps', 'chromium'], 600)
        executable = self.run('browser-location', [node, '-e', 'process.stdout.write(require(process.argv[1]).chromium.executablePath())', str(pw / 'index.js')], 10).decode()
        chromium = Path(executable).resolve(strict=True)
        tool_rows = {}
        for label, path in [('node', Path(node).resolve(strict=True)), ('chromium', chromium), ('playwright-package', pw / 'package.json'), ('playwright-core-package', tools / 'node_modules/playwright-core/package.json'), ('tools-lock', tools / 'package-lock.json'), ('installed-vite', self.source / 'node_modules/vite/package.json'), ('installed-typescript', self.source / 'node_modules/typescript/package.json')]:
            tool_rows[label] = binary_pin(path)
            if label.endswith('package') or label.startswith('installed-') or label == 'tools-lock':
                with (self.output / (label + '.original.json')).open('xb') as stream:
                    stream.write(read_file(path))
        save(self.output / 'tools-before.original.json', tool_rows)
        package = json.loads(read_file(self.source / 'package.json').decode('utf-8'))
        if package['scripts']['test'] != 'node --experimental-strip-types --test "test/**/*.test.ts"':
            raise RuntimeError('ORDINARY_UNIT_COMMAND_CHANGED')
        unit_raw = self.run('ordinary-units', [npm, 'test'], required=False)
        unit_text = unit_raw.decode('utf-8')
        expected_unit_ids = [name for row in manifest['unitTests'].values() for name in row['caseIDs']]
        observed_unit_ids = re.findall(r'^# Subtest: (.*)$', unit_text, re.M)
        totals = {key: re.findall(r'^# ' + key + r' (\d+)$', unit_text, re.M) for key in ['tests', 'pass', 'fail', 'skipped', 'todo']}
        if sorted(observed_unit_ids) != sorted(expected_unit_ids) or totals != {'tests': [str(len(expected_unit_ids))], 'pass': [str(len(expected_unit_ids))], 'fail': ['0'], 'skipped': ['0'], 'todo': ['0']}:
            self.failures.append('ORDINARY_UNIT_COMPLETENESS')
        self.run('typescript', [node, 'node_modules/typescript/bin/tsc', '--noEmit'], required=False)
        self.run('production-build', [node, 'node_modules/vite/bin/vite.js', 'build'], required=False)
        export = self.output / 'presentation'
        self.run('shared-presentation', [node, 'scripts/export-presentation.mjs', str(export)], required=False)
        for name in ['presentation.json', 'presentation-receipt.json']:
            if not (export / name).exists() or read_file(export / name) != read_file(self.source / 'presentation' / name):
                self.failures.append('SHARED_EXPORT_BYTES:' + name)
        browser_summaries = {}
        for index, path in enumerate(drivers):
            row = manifest['browserDrivers'][path]
            name = 'browser-' + str(index).zfill(2) + '-' + Path(path).stem.removeprefix('browser-')
            destination = self.output / name
            env = {'PREVIEW_SOURCE': str(self.source), 'PREVIEW_TEST_ROOT': str(self.source),
                   'PREVIEW_EVIDENCE': str(destination), 'PREVIEW_TEST_OUTPUT': str(destination),
                   'PLAYWRIGHT_MODULE': str(pw / ('index.mjs' if row['stdoutOnly'] else 'index.js')),
                   'CHROMIUM_EXECUTABLE': str(chromium)}
            raw = self.run(name, [node, path], env=env, required=False)
            try:
                if row['stdoutOnly']:
                    result = json.loads(raw.decode('utf-8'))
                    cases = result['results']
                    ids = [case['name'] for case in cases]
                    if result['cases'] != len(cases) or result['passed'] != len(cases):
                        raise RuntimeError('ORIGINAL_STDOUT_COUNTS')
                else:
                    result = json.loads(read_file(destination / 'result.original.json').decode('utf-8'))
                    cases = result['cases']
                    ids = [case['id'] for case in cases]
                    if result['status'] != row['successStatus'] or result['sourceCommit'] != before['commit'] or result['sourceTree'] != before['tree'] or result.get('pageErrors') != []:
                        raise RuntimeError('ORIGINAL_BROWSER_CLOSURE')
                    if result.get('inputsBefore') != result.get('inputsAfter') or not (result.get('sourceBytesPreserved') is True or result.get('sourcesUnchanged') is True):
                        raise RuntimeError('ORIGINAL_BROWSER_SOURCE_CHANGED')
                    if result.get(row['testHashField']) != row['sha256']:
                        raise RuntimeError('ORIGINAL_BROWSER_DRIVER_HASH')
                if ids != row['caseIDs'] or any(case['status'] != 'PASS' for case in cases):
                    raise RuntimeError('ALL_ORIGINAL_BROWSER_CASES_REQUIRED')
                browser_summaries[path] = {'caseIDs': ids, 'status': 'PASS'}
            except BaseException as error:
                self.failures.append(name + ':ORIGINAL_RESULT:' + repr(error))
        self.run('built-dist', [node, 'scripts/qualify-built-preview.mjs'], env={
            'PREVIEW_SOURCE': str(self.source), 'PREVIEW_EVIDENCE': str(self.output / 'built-dist'),
            'PLAYWRIGHT_MODULE': str(pw / 'index.js'), 'CHROMIUM_EXECUTABLE': str(chromium)}, required=False)
        try:
            shipping = json.loads(read_file(self.output / 'built-dist/result.original.json').decode('utf-8'))
            if shipping['status'] != 'PASS_BUILT_DIST_PUBLIC_API_SMOKE' or [row['id'] for row in shipping['cases']] != ['built-dist/public-load-and-package-assets', 'built-dist/public-reload-preserves-source'] or any(row['status'] != 'PASS' for row in shipping['cases']):
                raise RuntimeError('SHIPPING_SMOKE_RESULT')
        except BaseException as error:
            self.failures.append('BUILT_DIST_ORIGINAL:' + repr(error))
        after = self.snapshot('source-after')
        if before != after or read_file(manifest_path) != manifest_raw:
            raise RuntimeError('COMPLETE_SOURCE_AFTER')
        for row in tool_rows.values():
            if binary_pin(Path(row['path'])) != row:
                raise RuntimeError('TOOL_BYTES_CHANGED')
        save(self.output / 'tools-after.original.json', tool_rows)
        dist = self.source / 'dist'
        if dist.is_dir():
            shutil.copytree(dist, self.output / 'dist', symlinks=True)
        return {'source': before['commit'], 'tree': before['tree'], 'parents': before['parents'],
                'sourceFiles': len(before['files']), 'browserDrivers': browser_summaries,
                'requiredBrowserDrivers': drivers, 'requiredUnitCases': expected_unit_ids,
                'inputManifestSHA256': sha(manifest_raw), 'nodeVersion': version}


def main():
    source = Path(os.environ['GITHUB_WORKSPACE'])
    output = Path(os.environ['RUNNER_TEMP']) / ('preview-qualification-' + os.environ['GITHUB_RUN_ID'] + '-' + os.environ['GITHUB_RUN_ATTEMPT'])
    output.mkdir()
    result = {'schema': 'preview-combined-hosted-qualification/1', 'status': 'FAIL',
              'requestedRuntimeHost': 'GitHub Actions ubuntu-24.04', 'profileSeconds': WHOLE_SECONDS,
              'actualRunner': {key: os.environ.get(key) for key in ['RUNNER_OS', 'RUNNER_ARCH', 'ImageOS', 'ImageVersion', 'GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT', 'GITHUB_SHA']},
              'productAcceptance': False, 'nativeAcceptance': False}
    result_path = output / 'result.original.json'
    owner = None
    budget = WholeBudget(WHOLE_SECONDS, cleanup_seconds=CLEANUP_SECONDS, final_reserve=60)
    try:
        with budget:
            owner = Qualification(source, output, budget)
            result.update(owner.execute())
            result['commands'] = owner.records
            result['failures'] = owner.failures
            result['allOwnedCommandGroupsClosed'] = all(row['cleanup']['parentReaped'] and row['cleanup']['noLiveGroupMembers'] for row in owner.records)
            result['allOwnedCommandGroupsAbsent'] = all(row['cleanup'].get('after', {}).get('state') == 'ABSENT' for row in owner.records)
            total = 0
            members = {}
            for path in sorted(output.rglob('*')):
                budget.check()
                if path.is_dir():
                    continue
                body = read_file(path)
                total += len(body)
                if total > ARTIFACT_LIMIT:
                    raise RuntimeError('ARTIFACT_BYTES_LIMIT')
                members[str(path.relative_to(output))] = {'bytes': len(body), 'sha256': sha(body)}
            save(output / 'members.original.json', members)
            if not owner.failures and result['allOwnedCommandGroupsClosed']:
                result['status'] = 'PASS_ALL_BOUND_PREVIEW_QUALIFICATION'
            budget.check()
            save(result_path, result)
            print(json.dumps({'status': result['status'], 'output': str(output)}), flush=True)
            budget.check()
        if time.monotonic() >= budget.deadline or budget.cancel_signal is not None:
            raise RuntimeError('LATE_CLOSING_DEADLINE_OR_CANCELLATION')
    except BaseException as error:
        if result_path.exists():
            result_path.rename(output / 'result.before-terminal-demotion.original.json')
        result.update({'status': 'FAIL', 'error': repr(error), 'traceback': traceback.format_exc(),
                       'commands': owner.records if owner else [], 'failures': owner.failures if owner else []})
        save(result_path, result)
        return 1
    return 0 if result['status'] == 'PASS_ALL_BOUND_PREVIEW_QUALIFICATION' else 1


if __name__ == '__main__':
    sys.exit(main())
