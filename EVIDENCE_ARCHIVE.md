# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-uuid-lookup-67096aab` |
| Parent commit | `4bef07a7d2fc61a9e7ddabc94ad3c03ea7f4265d` |
| Files offloaded | 106 (1,101,474 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-uuid-lookup-67096aab/evidence.tar.zst` |
| Archive SHA256 | `180f954b19969dc04bc88bb02aad4f640ba1cd9d3d0e7fc76577869a3d6c085d` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-uuid-lookup-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 4bef07a7d2fc61a9e7ddabc94ad3c03ea7f4265d -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
