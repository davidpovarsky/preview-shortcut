# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-boolean-accessibility-67096aab` |
| Parent commit | `faf46b12b87ac9862da0435dbc1f5d1e488435ce` |
| Files offloaded | 96 (1,032,968 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-boolean-accessibility-67096aab/evidence.tar.zst` |
| Archive SHA256 | `893cf7db7e92a68372ec81fb8e2d87d1fe04d005a1352c6e720e18475c1e9bdd` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-boolean-accessibility-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout faf46b12b87ac9862da0435dbc1f5d1e488435ce -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
