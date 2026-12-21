# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-reference-navigation-67096aab` |
| Parent commit | `327b0478bfd5ec8fde95ac7b0a197a1e4d0785b2` |
| Files offloaded | 102 (1,065,691 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-reference-navigation-67096aab/evidence.tar.zst` |
| Archive SHA256 | `7c8a4dc0ae6fb1960c5c72db12aae81afaf02d5b717fde3cab14abe0a75c1e37` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-reference-navigation-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 327b0478bfd5ec8fde95ac7b0a197a1e4d0785b2 -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
