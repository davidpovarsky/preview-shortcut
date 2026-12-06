from pathlib import Path
import json,subprocess,hashlib,datetime,os,tarfile
root=Path('/Users/m1/builds/cherri-next-preview-variable-flow-4343abda');source=root/'source';out=root/'evidence/packed-01'
frozen=json.loads((root/'evidence/candidate-02-delta/browser/result.original.json').read_text())['inputsAfter']
for name,digest in frozen.items():assert hashlib.sha256((source/name).read_bytes()).hexdigest()==digest,name
raw=(out/'pack.stdout.original.log').read_text()
candidates=[]
offset=0
for line in raw.splitlines(keepends=True):
 if line.startswith('['):
  try:
   parsed=json.loads(raw[offset:])
   if isinstance(parsed,list) and len(parsed)==1 and isinstance(parsed[0],dict) and parsed[0].get('name')=='preview-shortcut':candidates.append((offset,parsed))
  except json.JSONDecodeError:pass
 offset+=len(line)
assert len(candidates)==1,len(candidates)
offset,listing=candidates[0]
archive=out/listing[0]['filename'];assert archive.parent==out and archive.is_file()
archiveSHA=hashlib.sha256(archive.read_bytes()).hexdigest()
assert archive.stat().st_size==listing[0]['size']
with tarfile.open(archive,'r:gz') as tf:
 members=tf.getmembers()
 for member in members:
  parts=Path(member.name).parts
  assert parts and parts[0]=='package' and '..' not in parts and not member.name.startswith('/')
  assert member.isfile() or member.isdir(),member.name
 assert not (out/'package').exists()
 for member in members:tf.extract(member,path=out)
package=out/'package';manifest=json.loads((package/'package.json').read_text())
targets={'manifest':'package.json','entry':manifest['exports']['.']['import'],'css':manifest['exports']['./css'],'types':manifest['typings'],'flowTypes':'dist/variable-flow.d.ts','panelTypes':'dist/variable-flow-panel.d.ts'}
exportHashes={}
for key,name in targets.items():
 b=(package/name).read_bytes();assert b==(source/name).read_bytes()
 exportHashes[key]={'path':name,'sha256':hashlib.sha256(b).hexdigest()}
receipt={'schema':'preview-variable-flow-original-package/1','at':datetime.datetime.now(datetime.timezone.utc).isoformat(),
 'command':['/opt/homebrew/bin/npm','pack','--ignore-scripts','--json','--pack-destination',str(out)],
 'npmPackExitCode':0,'exitEvidence':'Original controller passed its p.returncode==0 assertion, then failed while decoding mixed stdout.',
 'originalControllerJob':'job_a35046b89d60','originalControllerExitCode':1,
 'parseCorrection':'Decode the one complete trailing JSON array without modifying original stdout; no command replay.',
 'jsonStartsAtCharacter':offset,'unexpectedPrepareBuildObserved':True,
 'prepareEvidence':'Original stderr explicitly records prepare -> npm run build -> tsc && vite build; original stdout records successful build then package JSON.',
 'archive':str(archive),'archiveBytes':archive.stat().st_size,'archiveSHA256':archiveSHA,'members':len(members),
 'targets':exportHashes,'sourceInputs':frozen,'packageTargetsEqualActualBuildOutputs':True}
original=out/'package.original.json';assert not original.exists();original.write_text(json.dumps(receipt,indent=2)+'\n')
env=dict(os.environ);env['PATH']='/opt/homebrew/bin:'+env.get('PATH','')
env.update({'PREVIEW_SOURCE':str(source),'PREVIEW_PACKED':str(package),'PREVIEW_EVIDENCE':str(out/'consumer'),'PLAYWRIGHT_MODULE':'/Users/m1/builds/cherri-next-preview-4343abda/tools/node_modules/playwright/index.js','CHROMIUM_EXECUTABLE':'/Users/m1/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'})
consumer=['/opt/homebrew/bin/node',str(root/'tools/packed-consumer.mjs')]
p=subprocess.run(consumer,cwd=source,env=env,capture_output=True,timeout=180)
(out/'consumer.stdout.original.log').write_bytes(p.stdout);(out/'consumer.stderr.original.log').write_bytes(p.stderr)
after={name:hashlib.sha256((source/name).read_bytes()).hexdigest() for name in frozen}
assert after==frozen
assert hashlib.sha256(archive.read_bytes()).hexdigest()==archiveSHA
final={'schema':'preview-variable-flow-package-consumer-controller/1','at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'packageReceiptSHA256':hashlib.sha256(original.read_bytes()).hexdigest(),'command':consumer,'exitCode':p.returncode,'stdoutSHA256':hashlib.sha256(p.stdout).hexdigest(),'stderrSHA256':hashlib.sha256(p.stderr).hexdigest(),'sourceUnchanged':True,'archiveUnchanged':True,'packReplay':False,'buildReplayByRecovery':False}
p=out/'result.original.json';assert not p.exists();p.write_text(json.dumps(final,indent=2)+'\n')
print(json.dumps({'receipt':str(p),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'archiveSHA256':archiveSHA,**final}))
