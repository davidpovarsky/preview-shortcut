# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `next/preview-action-parameters-4343abda` |
| Parent commit | `19de4b4c8af8e9a337f42ca05a096f5178c9c930` |
| Files offloaded | 149 (1,366,181 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/next__preview-action-parameters-4343abda/evidence.tar.zst` |
| Archive SHA256 | `f7cf404970c47b80d72118ea4b47d0df8cc49d5b9e1027b7ed7b6556909c7dc9` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/next__preview-action-parameters-4343abda/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 19de4b4c8af8e9a337f42ca05a096f5178c9c930 -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
