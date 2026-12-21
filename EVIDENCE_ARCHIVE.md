# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-coercion-labels-67096aab` |
| Parent commit | `4c819dff0151dcf3067d06b64d1e1a14c528e21f` |
| Files offloaded | 108 (1,096,552 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-coercion-labels-67096aab/evidence.tar.zst` |
| Archive SHA256 | `a48328e89c1418e4a65c8a62cc680ce7ee760b19ab40a53a3da9f3998de32b68` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-coercion-labels-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 4c819dff0151dcf3067d06b64d1e1a14c528e21f -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
