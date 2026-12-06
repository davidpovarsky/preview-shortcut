from pathlib import Path
import json,subprocess,hashlib,datetime,os
root=Path('/Users/m1/builds/cherri-next-preview-variable-flow-4343abda');source=root/'source';out=root/'evidence/baseline-01'
out.mkdir()
node=Path('/opt/homebrew/bin/node');playwright=Path('/Users/m1/builds/cherri-next-preview-4343abda/tools/node_modules/playwright/index.js')
browser=Path('/Users/m1/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')
assert node.is_file() and playwright.is_file() and browser.is_file()
env=dict(os.environ);env.update({'PATH':'/opt/homebrew/bin:'+env.get('PATH',''),'PREVIEW_SOURCE':str(source),'PREVIEW_EVIDENCE':str(out/'browser'),'PLAYWRIGHT_MODULE':str(playwright),'CHROMIUM_EXECUTABLE':str(browser),'PREVIEW_CASE_FILTER':'flow/sequential-last-write-and-input-before-same-action-write'})
cmd=[str(node),str(source/'test/browser-variable-flow.mjs')]
started=datetime.datetime.now(datetime.timezone.utc).isoformat()
p=subprocess.run(cmd,cwd=source,env=env,capture_output=True,timeout=180)
(out/'stdout.original.log').write_bytes(p.stdout);(out/'stderr.original.log').write_bytes(p.stderr)
result={'schema':'preview-variable-flow-baseline-controller/1','startedUTC':started,'finishedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'command':cmd,'exitCode':p.returncode,'stdoutSHA256':hashlib.sha256(p.stdout).hexdigest(),'stderrSHA256':hashlib.sha256(p.stderr).hexdigest(),'browserReceipt':str(out/'browser/result.original.json')}
receipt=out/'result.original.json';receipt.write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({'receipt':str(receipt),'sha256':hashlib.sha256(receipt.read_bytes()).hexdigest(),**result}))
