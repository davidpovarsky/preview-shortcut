from pathlib import Path
import json,subprocess,hashlib,datetime,os,tarfile
root=Path('/Users/m1/builds/cherri-next-preview-variable-flow-4343abda');source=root/'source';out=root/'evidence/packed-01'
out.mkdir()
frozen=json.loads((root/'evidence/candidate-02-delta/browser/result.original.json').read_text())['inputsAfter']
for name,digest in frozen.items():assert hashlib.sha256((source/name).read_bytes()).hexdigest()==digest,name
env=dict(os.environ);env['PATH']='/opt/homebrew/bin:'+env.get('PATH','')
cmd=['/opt/homebrew/bin/npm','pack','--ignore-scripts','--json','--pack-destination',str(out)]
p=subprocess.run(cmd,cwd=source,env=env,capture_output=True,timeout=60)
(out/'pack.stdout.original.log').write_bytes(p.stdout);(out/'pack.stderr.original.log').write_bytes(p.stderr)
assert p.returncode==0,(p.returncode,p.stderr.decode())
listing=json.loads(p.stdout);assert len(listing)==1
archive=out/listing[0]['filename'];archiveSHA=hashlib.sha256(archive.read_bytes()).hexdigest()
with tarfile.open(archive,'r:gz') as tf:
 members=tf.getmembers()
 for member in members:
  parts=Path(member.name).parts
  assert parts and parts[0]=='package' and '..' not in parts and not member.name.startswith('/')
  assert member.isfile() or member.isdir(),member.name
 for member in members:tf.extract(member,path=out)
package=out/'package';manifest=json.loads((package/'package.json').read_text())
targets={'manifest':'package.json','entry':manifest['exports']['.']['import'],'css':manifest['exports']['./css'],'types':manifest['typings'],'flowTypes':'dist/variable-flow.d.ts','panelTypes':'dist/variable-flow-panel.d.ts'}
exportHashes={key:{'path':name,'sha256':hashlib.sha256((package/name).read_bytes()).hexdigest()} for key,name in targets.items()}
receipt={'schema':'preview-variable-flow-original-package/1','at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'command':cmd,'exitCode':p.returncode,'archive':str(archive),'archiveBytes':archive.stat().st_size,'archiveSHA256':archiveSHA,'members':len(members),'targets':exportHashes,'sourceInputs':frozen,'scriptsSuppressed':'Original build already passed on frozen production; npm pack --ignore-scripts avoids a duplicate producer.'}
original=out/'package.original.json';original.write_text(json.dumps(receipt,indent=2)+'\n')
env.update({'PREVIEW_SOURCE':str(source),'PREVIEW_PACKED':str(package),'PREVIEW_EVIDENCE':str(out/'consumer'),'PLAYWRIGHT_MODULE':'/Users/m1/builds/cherri-next-preview-4343abda/tools/node_modules/playwright/index.js','CHROMIUM_EXECUTABLE':'/Users/m1/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'})
consumer=['/opt/homebrew/bin/node',str(root/'tools/packed-consumer.mjs')]
p=subprocess.run(consumer,cwd=source,env=env,capture_output=True,timeout=180)
(out/'consumer.stdout.original.log').write_bytes(p.stdout);(out/'consumer.stderr.original.log').write_bytes(p.stderr)
after={name:hashlib.sha256((source/name).read_bytes()).hexdigest() for name in frozen}
assert after==frozen
assert hashlib.sha256(archive.read_bytes()).hexdigest()==archiveSHA
final={'schema':'preview-variable-flow-package-consumer-controller/1','at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'packageReceiptSHA256':hashlib.sha256(original.read_bytes()).hexdigest(),'command':consumer,'exitCode':p.returncode,'stdoutSHA256':hashlib.sha256(p.stdout).hexdigest(),'stderrSHA256':hashlib.sha256(p.stderr).hexdigest(),'sourceUnchanged':True,'archiveUnchanged':True}
p=out/'result.original.json';p.write_text(json.dumps(final,indent=2)+'\n')
print(json.dumps({'receipt':str(p),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'archiveSHA256':archiveSHA,**final}))
