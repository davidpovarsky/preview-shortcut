import pathlib,json,datetime
_evidence=pathlib.Path('/mnt/development/projects/cherri-continuous-preview-header-wrap-11243ca6/evidence')
_failed=json.loads("{\"content\":[{\"type\":\"text\",\"text\":\"tool call error: tool call failed for `codex_apps/sentinelx.sentinel_script_run`\\n\\nCaused by:\\n    Mcp error: -32603: Internal error\"}],\"isError\":true}")
_rec={'recordedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'providerResult':_failed,'hostObservation':"UTC 2026-12-07T14:12:10.351573+00:00 OUTEXISTS False\nOWNPROCESSES []",'notificationRunningJobs':0,'decision':'No owned output directory or producer was observed after the internal tool error. Reuse the original guarded producer; its exclusive output directory prevents duplicate pack execution.'}
(_evidence/'build-dispatch-error.original.json').write_text(json.dumps(_rec,ensure_ascii=False,indent=2)+'\n')
import pathlib,subprocess,json,hashlib,os,time,datetime,shutil,tarfile,signal
base=pathlib.Path('/mnt/development/projects/cherri-continuous-preview-header-wrap-11243ca6');src=base/'source';out=base/'evidence/buildpack01'
assert not out.exists()
g=['git','-C',str(src)];head=subprocess.check_output(g+['rev-parse','HEAD'],text=True).strip()
assert head=='9ba2ef136756ed0978630e9de0bbcc28202aff78' and subprocess.check_output(g+['status','--porcelain'],text=True)==''
free=shutil.disk_usage(base).free
mem=int(next(l.split()[1] for l in pathlib.Path('/proc/meminfo').read_text().splitlines() if l.startswith('MemAvailable:')))*1024
need=128*1024**2;margin=1024**3
assert free>need+margin and mem>1024**3,dict(free=free,need=need,margin=margin,mem=mem)
out.mkdir();(out/'producer.original.py').write_bytes(pathlib.Path(__file__).read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def pins():
 names=subprocess.check_output(g+['ls-files','--cached','--others','--exclude-standard','-z']).split(b'\0')
 return {os.fsdecode(n):sha(src/os.fsdecode(n)) for n in names if n}
before=pins();(out/'source-pins.original.json').write_text(json.dumps(before,indent=2,sort_keys=True)+'\n')
argv=['npm','pack','--json','--pack-destination',str(out)]
cache=pathlib.Path('/mnt/development/projects/cherri-continuous-preview-descriptors-11243ca6/npm-cache');assert cache.is_dir()
env=dict(os.environ,npm_config_cache=str(cache))
start=time.monotonic();started=datetime.datetime.now(datetime.timezone.utc).isoformat();timed=False
with (out/'stdout.original.log').open('xb') as so,(out/'stderr.original.log').open('xb') as se:
 p=subprocess.Popen(argv,cwd=src,env=env,stdout=so,stderr=se,start_new_session=True)
 try:p.wait(timeout=120)
 except subprocess.TimeoutExpired:
  timed=True;os.killpg(p.pid,signal.SIGTERM)
  try:p.wait(timeout=3)
  except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.wait(timeout=2)
receipt={'schema':'preview-header-package-producer/1','source':head,'exitCode':p.returncode,'seconds':time.monotonic()-start,'timedOut':timed,'timeoutSeconds':120,'inputsUnchanged':before==pins(),'freeBytes':free,'incrementalBudgetBytes':need,'marginBytes':margin,'memAvailableBytes':mem,'startedUTC':started,'completedUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'argv':argv,'sourcePinsSHA256':sha(out/'source-pins.original.json'),'producerSHA256':sha(out/'producer.original.py'),'stdoutSHA256':sha(out/'stdout.original.log'),'stderrSHA256':sha(out/'stderr.original.log'),'npmCacheReused':str(cache)}
(out/'process.original.json').write_text(json.dumps(receipt,indent=2,sort_keys=True)+'\n')
print(json.dumps(receipt),flush=True);assert p.returncode==0 and not timed and receipt['inputsUnchanged']
tgz=list(out.glob('*.tgz'));assert len(tgz)==1
unpack=base/'candidate-package01';assert not unpack.exists();unpack.mkdir()
with tarfile.open(tgz[0]) as tf:
 members=tf.getmembers();assert all(m.name.startswith('package/') and '..' not in pathlib.PurePosixPath(m.name).parts and (m.isdir() or m.isfile()) for m in members)
 tf.extractall(unpack,filter='data')
package=unpack/'package';old=pathlib.Path('/mnt/development/projects/cherri-continuous-preview-descriptors-11243ca6/candidate-package01/package')
files={str(x.relative_to(package)):{'sha256':sha(x),'bytes':x.stat().st_size} for x in package.rglob('*') if x.is_file()}
oldfiles={str(x.relative_to(old)):{'sha256':sha(x),'bytes':x.stat().st_size} for x in old.rglob('*') if x.is_file()}
assert files.keys()==oldfiles.keys()
different={name:{'old':oldfiles[name],'new':record} for name,record in files.items() if record!=oldfiles[name]}
assert set(different)=={'dist/main.css'},different
newcss=(package/'dist/main.css').read_bytes();oldcss=(old/'dist/main.css').read_bytes()
prefix=0
while prefix<min(len(newcss),len(oldcss)) and newcss[prefix]==oldcss[prefix]:prefix+=1
suffix=0
while suffix<min(len(newcss)-prefix,len(oldcss)-prefix) and newcss[-1-suffix]==oldcss[-1-suffix]:suffix+=1
oldpart=oldcss[prefix:len(oldcss)-suffix] if suffix else oldcss[prefix:]
newpart=newcss[prefix:len(newcss)-suffix] if suffix else newcss[prefix:]
assert b'#shortcut-input' in newcss
artifact={'schema':'preview-header-package-artifact/1','source':head,'package':str(tgz[0]),'packageSHA256':sha(tgz[0]),'packageBytes':tgz[0].stat().st_size,'packageRoot':str(package),'files':files,'onlyChangedArtifactFiles':different,'cssDiff':{'commonPrefixBytes':prefix,'commonSuffixBytes':suffix,'old':oldpart.decode(),'new':newpart.decode()},'processSHA256':sha(out/'process.original.json'),'moduleUnchanged':sha(package/'dist/main.mjs')==sha(old/'dist/main.mjs'),'allOtherPackageFilesUnchanged':True}
(out/'artifact.original.json').write_text(json.dumps(artifact,indent=2,sort_keys=True)+'\n')
print(json.dumps({'status':'PASS','packageSHA256':artifact['packageSHA256'],'packageBytes':artifact['packageBytes'],'fileCount':len(files),'artifactSHA256':sha(out/'artifact.original.json'),'onlyChangedArtifactFiles':list(different),'cssDiff':artifact['cssDiff']}))
