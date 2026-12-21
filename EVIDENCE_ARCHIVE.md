# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-reference-names-67096aab` |
| Parent commit | `f82a725d652297e27801b85bdf1780ca92d9005a` |
| Files offloaded | 100 (1,059,051 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-reference-names-67096aab/evidence.tar.zst` |
| Archive SHA256 | `3bade12d0db272dad512f5e45462b52085c52e7973881f16a15d2fddf6aaba96` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-reference-names-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout f82a725d652297e27801b85bdf1780ca92d9005a -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
