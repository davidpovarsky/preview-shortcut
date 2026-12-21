# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-variables-panel-67096aab` |
| Parent commit | `4b8f6741ebbc26952cf6ca6ea6b7c5ccebd4707e` |
| Files offloaded | 100 (1,058,898 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-variables-panel-67096aab/evidence.tar.zst` |
| Archive SHA256 | `6e265abd6d5b172a68bece8ca5fd8eabcad7c2bed4ca84d6951912e845b13edd` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-variables-panel-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 4b8f6741ebbc26952cf6ca6ea6b7c5ccebd4707e -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
