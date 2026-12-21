# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-parameter-label-text-67096aab` |
| Parent commit | `c25ad726aa20284bc4a238b7d8d73906827828d6` |
| Files offloaded | 112 (1,138,883 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-parameter-label-text-67096aab/evidence.tar.zst` |
| Archive SHA256 | `5971ce2f4a73b032acf02a35bb1d27421d0a294674c0cc15aeaffaa63f3e1c66` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-parameter-label-text-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout c25ad726aa20284bc4a238b7d8d73906827828d6 -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
