# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `continuous/preview-header-wrap-11243ca6` |
| Parent commit | `8263c8a1c8fefda431218a6ed88050d85849af79` |
| Files offloaded | 232 (10,298,988 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/continuous__preview-header-wrap-11243ca6/evidence.tar.zst` |
| Archive SHA256 | `dc8694f415f41639dbbafe0769cdcc06b82b7247da6a497917eb1153d3e0c104` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/continuous__preview-header-wrap-11243ca6/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 8263c8a1c8fefda431218a6ed88050d85849af79 -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
