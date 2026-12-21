# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `sqc/verified-sync-20261213-4af3` |
| Parent commit | `692c5938261b72a18617f02165b6d878407a8cba` |
| Files offloaded | 329 (12,512,580 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/sqc__verified-sync-20261213-4af3/evidence.tar.zst` |
| Archive SHA256 | `0eff74d8f56cd7c16ff2066f044ddae9565b89461251bd1cd1a1eacf26bbde60` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/sqc__verified-sync-20261213-4af3/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 692c5938261b72a18617f02165b6d878407a8cba -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
