from pathlib import Path
import os, sys, json, hashlib, datetime, shutil, subprocess, importlib.util, tarfile
sys.dont_write_bytecode = True
ROOT = Path("/mnt/development/projects/cherri-continuous-preview-title-label-wrap-11243ca6")
SOURCE = ROOT / "source"
OUT = ROOT / "evidence/buildpack01"
UNPACK = ROOT / "candidate-package01"
HEAD = "a5c9adf83eab7cee05166ac80f4a9108a5a76241"
BASE = "8263c8a1c8fefda431218a6ed88050d85849af79"
DEPENDENCIES = Path("/mnt/development/projects/cherri-final-presentation-af233cf2/shared-source/node_modules")
CACHE = Path("/mnt/development/projects/cherri-continuous-preview-descriptors-11243ca6/npm-cache")
OLD_ARTIFACT = Path("/mnt/development/projects/cherri-continuous-preview-header-wrap-11243ca6/evidence/buildpack01/artifact.original.json")
HELPER = Path("/mnt/development/projects/cherri-final-native-references-af233cf2/tools/ci/distinct_functions/owned_source_process.py")
sha = lambda p: hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert not OUT.exists() and not UNPACK.exists()
assert sha(HELPER) == "4672474ddb270a5857914041ebb279f20431f87e9da173e6cd8bf83b3fb11c85"
spec = importlib.util.spec_from_file_location("title_package_original_owner", HELPER)
helper = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = helper
spec.loader.exec_module(helper)
git = ["git", "-C", str(SOURCE)]
def git_text(*args):
    return subprocess.check_output(git + list(args), text=True).strip()
assert git_text("rev-parse", "HEAD") == HEAD
assert git_text("status", "--porcelain=v1") == ""
assert git_text("diff", "--name-only", BASE, HEAD) == "src/style.css"
assert sha(SOURCE / "src/style.css") == "1c88bf4318df6c110858ee9c84ceb0410cf06fa78e399e3338234820fbbd9525"
assert sha(SOURCE / "package.json") == "52d16b5310a97c8d0a5650204199e4e20885e17b91fa05d0b6918a9dd129e3b3"
old = json.loads(OLD_ARTIFACT.read_text())
assert old["source"] == "9ba2ef136756ed0978630e9de0bbcc28202aff78"
assert old["packageSHA256"] == "0a8bc58b03d536b0d6f58007e5f4b284f0babb1766b0326e43392a841496f843"
OLD_PACKAGE = Path(old["packageRoot"])
assert len(old["files"]) == 102
for name, pin in old["files"].items():
    assert sha(OLD_PACKAGE / name) == pin["sha256"]
assert DEPENDENCIES.is_dir() and not DEPENDENCIES.is_symlink() and CACHE.is_dir()
dependency_names = [
    "typescript/package.json", "typescript/bin/tsc", "typescript/lib/tsc.js",
    "vite/package.json", "vite/bin/vite.js", "framework7/package.json",
    "postcss/package.json", "autoprefixer/package.json", "@fullhuman/postcss-purgecss/package.json"
]
dependency_pins = {name: sha(DEPENDENCIES / name) for name in dependency_names}
assert {0, 1} <= os.sched_getaffinity(0)
producers = []
for p in Path("/proc").iterdir():
    if not p.name.isdigit():
        continue
    try:
        cmd = (p / "cmdline").read_bytes().replace(b"\0", b" ").decode(errors="replace")
        comm = (p / "comm").read_text().strip()
        if "/cherri" in cmd and comm in ("node", "npm", "go", "compile", "link", "esbuild"):
            affinity = sorted(os.sched_getaffinity(int(p.name)))
            producers.append({"pid": int(p.name), "comm": comm, "command": cmd, "CPUs": affinity})
    except (FileNotFoundError, ProcessLookupError, PermissionError):
        continue
assert not [p for p in producers if set(p["CPUs"]) & {0, 1}], "Allocated CPUs have an observed Cherri producer"
memory = {line.split(":")[0]: int(line.split(":")[1].split()[0]) * 1024
          for line in Path("/proc/meminfo").read_text().splitlines()}
admission = {
    "atUTC": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "allocation": "Root accepted a5c9 source and allocated one npm pack <=120s plus frozen3-case browser <=60s on CPU0-1; no old suite replay.",
    "source": HEAD, "assignedCPUs": [0, 1], "observedOtherCherriProducers": producers,
    "diskFreeBytes": shutil.disk_usage(ROOT).free, "memoryAvailableBytes": memory["MemAvailable"],
    "packageBudgetBytes": 134217728, "evidenceBudgetBytes": 67108864,
    "remainingDiskFloorBytes": 1073741824, "ownRSSLimitBytes": 1073741824,
    "childSeconds": 120, "wholeSeconds": 150, "cleanupSeconds": 5, "finalReserveSeconds": 10,
    "dependencyRoot": str(DEPENDENCIES), "cacheRoot": str(CACHE), "dependencyInstallation": False
}
assert admission["diskFreeBytes"] >= 134217728 + 67108864 + 1073741824
assert admission["memoryAvailableBytes"] >= 1073741824
OUT.mkdir(parents=True)
helper.original(OUT / "producer.original.py", Path(__file__).read_bytes())
helper.original(OUT / "admission.original.json", admission)
helper.original(OUT / "dependency-pins.before.original.json", dependency_pins)
node = SOURCE / "node_modules"
assert not node.exists() and not node.is_symlink()
node.symlink_to(DEPENDENCIES, target_is_directory=True)
helper.original(OUT / "dependency-link.original.json", {
    "path": str(node), "target": str(DEPENDENCIES), "createdOwnedIgnoredLink": True,
    "previouslyAbsent": True, "permissionChanges": 0
})
def source_pins():
    names = subprocess.check_output(git + ["ls-files", "-z"]).split(b"\0")
    return {os.fsdecode(name): sha(SOURCE / os.fsdecode(name)) for name in names if name}
before = source_pins()
helper.original(OUT / "source-before.original.json", before)
ownership = {"pid": None, "startTicks": None, "peakRSSBytes": 0, "samples": 0}
def journal(event, row):
    if event == "started":
        pid = row["pid"]
        raw = (Path("/proc") / str(pid) / "stat").read_text()
        fields = raw[raw.rfind(")") + 2:].split()
        assert int(fields[2]) == pid and int(fields[3]) == pid
        ownership.update(pid=pid, startTicks=int(fields[19]))
def own_package_bytes():
    return sum(p.stat().st_size for folder in (OUT, UNPACK, SOURCE / "dist")
               if folder.exists() for p in folder.rglob("*") if p.is_file())
def monitor():
    assert own_package_bytes() <= 134217728, "Owned package budget"
    assert shutil.disk_usage(ROOT).free >= 1073741824, "Preserved disk floor"
    if ownership["pid"] is None:
        return
    observation = helper.group_observation(ownership["pid"])
    assert observation["state"] != "UNKNOWN", "Owned group must remain observable"
    rss = 0
    for member in observation["members"]:
        if member["state"] in ("Z", "X"):
            continue
        try:
            data = {key: value.strip() for key, value in
                    (line.split(":", 1) for line in
                     (Path("/proc") / str(member["pid"]) / "status").read_text().splitlines() if ":" in line)}
            assert int(data["Uid"].split()[0]) == os.getuid(), "Owned UID mismatch"
            assert os.sched_getaffinity(member["pid"]) <= {0, 1}, "CPU allocation escaped"
            rss += int(data.get("VmRSS", "0 kB").split()[0]) * 1024
        except (FileNotFoundError, ProcessLookupError):
            pass
    ownership["samples"] += 1
    ownership["peakRSSBytes"] = max(ownership["peakRSSBytes"], rss)
    assert rss <= 1073741824, "Owned RSS limit"
env = dict(os.environ, npm_config_cache=str(CACHE), PYTHONDONTWRITEBYTECODE="1")
argv = ["taskset", "-c", "0,1", "npm", "pack", "--json", "--pack-destination", str(OUT)]
artifact = None
with helper.WholeBudget(150, cleanup_seconds=5, final_reserve=10) as budget:
    row = helper.run_owned(argv, cwd=SOURCE, env=env, output=OUT, name="package",
                           budget=budget, seconds=120, monitor=monitor, journal=journal)
    with budget.finalizing():
        after = source_pins()
        dependencies_after = {name: sha(DEPENDENCIES / name) for name in dependency_names}
        helper.original(OUT / "source-after.original.json", after)
        helper.original(OUT / "dependency-pins.after.original.json", dependencies_after)
        source_unchanged = before == after and git_text("rev-parse", "HEAD") == HEAD and git_text("status", "--porcelain=v1") == ""
        receipt = {
            "schema": "cherri-title-label-package-process/1",
            "atUTC": datetime.datetime.now(datetime.timezone.utc).isoformat(), "source": HEAD,
            "sourceUnchanged": source_unchanged, "dependencyPinsUnchanged": dependency_pins == dependencies_after,
            "admission": admission, "ownership": ownership, "process": row,
            "oldComponentCasesReplayed": 0, "oldWebsiteCasesReplayed": 0, "nativeInvocations": 0,
            "packageAcceptance": False
        }
        helper.original(OUT / "receipt.original.json", receipt)
        assert source_unchanged and dependency_pins == dependencies_after
        assert row["status"] == "PASS" and row["exitCode"] == 0 and not row["timedOut"]
        archives = list(OUT.glob("*.tgz"))
        assert len(archives) == 1
        UNPACK.mkdir()
        with tarfile.open(archives[0]) as archive:
            members = archive.getmembers()
            assert all(m.name.startswith("package/") and ".." not in Path(m.name).parts
                       and (m.isfile() or m.isdir()) for m in members)
            archive.extractall(UNPACK, filter="data")
        package = UNPACK / "package"
        files = {str(p.relative_to(package)): {"bytes": p.stat().st_size, "sha256": sha(p)}
                 for p in sorted(package.rglob("*")) if p.is_file()}
        assert len(files) == 102 and files.keys() == old["files"].keys()
        changes = {name: {"before": old["files"][name], "after": value}
                   for name, value in files.items() if value != old["files"][name]}
        assert set(changes) == {"dist/main.css"}, changes
        css = (package / "dist/main.css").read_bytes()
        original_css = (OLD_PACKAGE / "dist/main.css").read_bytes()
        prefix = 0
        while prefix < min(len(css), len(original_css)) and css[prefix] == original_css[prefix]:
            prefix += 1
        suffix = 0
        while suffix < min(len(css) - prefix, len(original_css) - prefix) and css[-1-suffix] == original_css[-1-suffix]:
            suffix += 1
        original_piece = original_css[prefix:len(original_css)-suffix] if suffix else original_css[prefix:]
        current_piece = css[prefix:len(css)-suffix] if suffix else css[prefix:]
        artifact = {
            "schema": "cherri-title-label-package-artifact/1", "source": HEAD,
            "package": str(archives[0]), "packageRoot": str(package),
            "packageBytes": archives[0].stat().st_size, "packageSHA256": sha(archives[0]),
            "tarMembers": len(members), "files": files, "onlyChangedArtifactFiles": changes,
            "unchangedArtifactFiles": 101,
            "cssDiff": {"commonPrefixBytes": prefix, "commonSuffixBytes": suffix,
                        "old": original_piece.decode(), "new": current_piece.decode()},
            "moduleUnchanged": files["dist/main.mjs"] == old["files"]["dist/main.mjs"],
            "processReceiptSHA256": sha(OUT / "receipt.original.json"), "browserQualification": "PENDING",
            "sourceUnchanged": True, "nativeInvocations": 0
        }
        helper.original(OUT / "artifact.original.json", artifact)
        monitor()
        print(json.dumps({"status": "PACKAGE_PASS_BROWSER_PENDING", "source": HEAD,
                          "elapsedSeconds": row["elapsedSeconds"], "peakRSSBytes": ownership["peakRSSBytes"],
                          "packageSHA256": artifact["packageSHA256"], "packageBytes": artifact["packageBytes"],
                          "files": len(files), "unchangedFiles": 101,
                          "cssDiff": artifact["cssDiff"], "artifactSHA256": sha(OUT / "artifact.original.json")}), flush=True)
