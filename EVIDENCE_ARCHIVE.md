# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `next/preview-panel-navigation-4343abda` |
| Parent commit | `b2158292c0c073d74beb91a00797ab023aff7b1c` |
| Files offloaded | 195 (7,162,361 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/next__preview-panel-navigation-4343abda/evidence.tar.zst` |
| Archive SHA256 | `484088e244af93482e6601284b10b930c45125b028fe19c63e7bd4b61643e272` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/next__preview-panel-navigation-4343abda/MANIFEST.tsv` |

Restore any offloaded file: `git checkout b2158292c0c073d74beb91a00797ab023aff7b1c -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
