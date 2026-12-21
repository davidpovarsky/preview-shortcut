# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-no-input-behavior-67096aab` |
| Parent commit | `c28b4738eb3d1cb39ded3695c19ec0307816ee8e` |
| Files offloaded | 116 (1,164,241 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-no-input-behavior-67096aab/evidence.tar.zst` |
| Archive SHA256 | `ba63577b9d550af015d1b473afa8eb68b2cf6aa9ee0d88bb8c226cf6381723e4` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-no-input-behavior-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout c28b4738eb3d1cb39ded3695c19ec0307816ee8e -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
