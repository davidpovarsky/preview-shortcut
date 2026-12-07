from pathlib import Path
import os,sys,json,hashlib,datetime,shutil,subprocess,importlib.util
sys.dont_write_bytecode=True
root=Path('/mnt/development/projects/cherri-continuous-preview-title-label-wrap-11243ca6')
source=root/'source';control=root/'evidence/candidate01-process';target=root/'evidence/candidate01'
assert not control.exists() and not target.exists()
driver=root/'prepared/browser-title-label-wrap02.mjs'
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha(driver)=='45dd71dfeeebf4b643d01a62ef2a1f222a81751b028515e2dacf8b17d4eb7478'
helperPath=Path('/mnt/development/projects/cherri-final-native-references-af233cf2/tools/ci/distinct_functions/owned_source_process.py')
assert sha(helperPath)=='4672474ddb270a5857914041ebb279f20431f87e9da173e6cd8bf83b3fb11c85'
spec=importlib.util.spec_from_file_location('title_label_owned_original',helperPath);helper=importlib.util.module_from_spec(spec);sys.modules[spec.name]=helper;spec.loader.exec_module(helper)
artifactPath=Path('/mnt/development/projects/cherri-continuous-preview-title-label-wrap-11243ca6/evidence/buildpack01/artifact.original.json')
assert sha(artifactPath)=='aa407f40a5e853603fe6de95cda96cfb0997ef92bdaa13f4b404f4d377c387fd'
artifact=json.loads(artifactPath.read_text());distribution=Path(artifact['packageRoot'])
assert artifact['packageSHA256']=='83092970543251251e1d425b380bc48747934792b29b125e74124cd91e787be9'
assert artifact['source']=='a5c9adf83eab7cee05166ac80f4a9108a5a76241'
assert len(artifact['files'])==102
for name,pin in artifact['files'].items():
 p=distribution/name;assert p.stat().st_size==pin['bytes'] and sha(p)==pin['sha256']
browserReceipt=Path('/mnt/development/projects/cherri-continuous-preview-header-site-11243ca6/evidence/browser-restore01/receipt.original.json')
restoration=json.loads(browserReceipt.read_text())
assert restoration['status']=='PASS_EXACT_ORIGINAL_BROWSER_RESTORED' and restoration['matchesOriginal']
browser=restoration['executable'];assert sha(browser['path'])==browser['sha256']=='24eb0a14de64ab0c9c2e283a5512ca817db64af8fd853cdb4d818f19a8e23b9b'
g=['git','-C',str(source)]
head=subprocess.check_output(g+['rev-parse','HEAD'],text=True).strip();status=subprocess.check_output(g+['status','--porcelain'],text=True)
assert head=='a5c9adf83eab7cee05166ac80f4a9108a5a76241' and status==''
assert {0,1}<=os.sched_getaffinity(0)
mem={l.split(':')[0]:int(l.split(':')[1].split()[0])*1024 for l in Path('/proc/meminfo').read_text().splitlines()}
admission={'atUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'diskFreeBytes':shutil.disk_usage(root).free,'memoryAvailableBytes':mem['MemAvailable'],'ownEvidenceBudgetBytes':67108864,'remainingDiskFloorBytes':1073741824,'ownRSSLimitBytes':1073741824,'assignedCPUs':[0,1],'catalogReservedCPUs':[2,3],'childSeconds':60,'wholeSeconds':90,'cleanupSeconds':5,'finalReserveSeconds':10,'allocation':'Root browser-only allocation 2026-12-07; no compiler/npm/package build.'}
assert admission['diskFreeBytes']>=67108864+1073741824 and admission['memoryAvailableBytes']>=1073741824
control.mkdir(parents=True)
helper.original(control/'admission.original.json',admission)
helper.original(control/'producer.original.py',Path(__file__).read_bytes())
def pins():
 names=subprocess.check_output(g+['ls-files','-z']).split(b'\0')
 return {os.fsdecode(n):sha(source/os.fsdecode(n))for n in names if n}
before=pins();helper.original(control/'source-before.original.json',before)
env=dict(os.environ,PREVIEW_SOURCE=str(source),PREVIEW_PACKAGE_DIR=str(distribution),
 PREVIEW_EVIDENCE=str(target),PLAYWRIGHT_MODULE='/mnt/development/projects/cherri-final-presentation-af233cf2/browser-tools/node_modules/playwright',
 PREVIEW_BROWSER_EXECUTABLE=browser['path'],PYTHONDONTWRITEBYTECODE='1')
ownership={'pid':None,'startTicks':None,'peakRSSBytes':0,'samples':0}
def journal(event,row):
 if event=='started':
  pid=row['pid'];raw=(Path('/proc')/str(pid)/'stat').read_text();fields=raw[raw.rfind(')')+2:].split()
  assert int(fields[2])==pid and int(fields[3])==pid
  ownership.update(pid=pid,startTicks=int(fields[19]))
def monitor():
 assert sum(p.stat().st_size for p in (root/'evidence').rglob('*')if p.is_file())<=67108864,'Owned evidence cap'
 assert shutil.disk_usage(root).free>=1073741824,'Preserved disk floor'
 if ownership['pid'] is None:return
 obs=helper.group_observation(ownership['pid'])
 assert obs['state']!='UNKNOWN','Owned process group identity must remain observable'
 rss=0
 for member in obs['members']:
  if member['state'] in ('Z','X'):continue
  try:
   data={k:v.strip()for k,v in(line.split(':',1)for line in (Path('/proc')/str(member['pid'])/'status').read_text().splitlines()if ':'in line)}
   assert int(data['Uid'].split()[0])==os.getuid(),'Owned process UID mismatch'
   assert os.sched_getaffinity(member['pid'])<={0,1},'Child escaped assigned CPU affinity'
   rss+=int(data.get('VmRSS','0 kB').split()[0])*1024
  except (FileNotFoundError,ProcessLookupError):pass
 ownership['samples']+=1;ownership['peakRSSBytes']=max(ownership['peakRSSBytes'],rss)
 assert rss<=1073741824,'Owned browser process group RSS cap'
argv=['taskset','-c','0,1','node',str(driver)]
with helper.WholeBudget(90,cleanup_seconds=5,final_reserve=10)as budget:
 row=helper.run_owned(argv,cwd=source,env=env,output=control,name='browser',budget=budget,seconds=60,monitor=monitor,journal=journal)
 with budget.finalizing():
  after=pins();helper.original(control/'source-after.original.json',after)
  assert before==after and subprocess.check_output(g+['rev-parse','HEAD'],text=True).strip()==head and subprocess.check_output(g+['status','--porcelain'],text=True)==status
  assert sha(driver)=='45dd71dfeeebf4b643d01a62ef2a1f222a81751b028515e2dacf8b17d4eb7478'
  assert sha(browser['path'])==browser['sha256']
  for name,pin in artifact['files'].items():assert sha(distribution/name)==pin['sha256']
  resultPath=target/'result.original.json';result=json.loads(resultPath.read_text())if resultPath.is_file()else None
  receipt={'schema':'cherri-preview-title-label-original-process/1','atUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'phase':'candidate01','source':head,'sourceStatus':status,'sourceFiles':len(before),'sourceUnchanged':True,'driverSHA256':sha(driver),'packageSHA256':artifact['packageSHA256'],'packageManifestSHA256':sha(artifactPath),'packageFilesUnchanged':True,'browser':browser,'browserRestorationReceiptSHA256':sha(browserReceipt),'admission':admission,'ownership':ownership,'process':row,'browserStatus':result.get('status')if result else'MISSING','browserResultSHA256':sha(resultPath)if result else None,'cases':[{'name':x.get('name'),'status':x.get('status'),'error':x.get('error'),'clipped':len(x.get('geometry',{}).get('clipped',[]))}for x in result['cases']]if result else[],'oldWebsiteCasesReplayed':0,'oldComponentCasesReplayed':0,'builds':0,'nativeInvocations':0}
  helper.original(control/'receipt.original.json',receipt)
  print(json.dumps({'phase':'candidate01','processStatus':row['status'],'exitCode':row['exitCode'],'seconds':row['elapsedSeconds'],'peakRSSBytes':ownership['peakRSSBytes'],'sourceUnchanged':True,'browserStatus':receipt['browserStatus'],'cases':receipt['cases'],'receipt':str(control/'receipt.original.json'),'sha256':sha(control/'receipt.original.json')}),flush=True)
raise SystemExit(row['exitCode']if isinstance(row['exitCode'],int)and row['exitCode']>=0 else 1)
