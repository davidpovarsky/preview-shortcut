from pathlib import Path
import json,subprocess,hashlib,datetime,os
root=Path('/Users/m1/builds/cherri-next-preview-variable-flow-4343abda');source=root/'source';out=root/'evidence/candidate-02-delta'
out.mkdir()
env=dict(os.environ);env.update({'PATH':'/opt/homebrew/bin:'+env.get('PATH',''),'PREVIEW_SOURCE':str(source),'PREVIEW_EVIDENCE':str(out/'browser'),'PLAYWRIGHT_MODULE':'/Users/m1/builds/cherri-next-preview-4343abda/tools/node_modules/playwright/index.js','CHROMIUM_EXECUTABLE':'/Users/m1/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'})
env['PREVIEW_CASE_FILTER']='flow/hebrew-rtl-narrow-safe-labels-and-nested-root-navigation,flow/delta-candidate-budget-and-variable-bounds-refuse-partial-results'
commands=[('browser',['/opt/homebrew/bin/node',str(source/'test/browser-variable-flow.mjs')])]
started=datetime.datetime.now(datetime.timezone.utc).isoformat()
results=[]
for name,cmd in commands:
 p=subprocess.run(cmd,cwd=source,env=env,capture_output=True,timeout=180)
 (out/(name+'.stdout.original.log')).write_bytes(p.stdout);(out/(name+'.stderr.original.log')).write_bytes(p.stderr)
 results.append({'name':name,'command':cmd,'exitCode':p.returncode,'stdoutSHA256':hashlib.sha256(p.stdout).hexdigest(),'stderrSHA256':hashlib.sha256(p.stderr).hexdigest()})
 if p.returncode:break
receipt=out/'result.original.json';receipt.write_text(json.dumps({'schema':'preview-variable-flow-candidate-controller/1','startedUTC':started,'finishedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'commands':results},indent=2)+'\n')
print(json.dumps({'receipt':str(receipt),'sha256':hashlib.sha256(receipt.read_bytes()).hexdigest(),'commands':results}))
