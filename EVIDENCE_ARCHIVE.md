# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `continuous/preview-descriptors-11243ca6` |
| Parent commit | `afe9b289bbc0f958636cdcfdf05deeccccdbbfb0` |
| Files offloaded | 207 (9,846,313 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/continuous__preview-descriptors-11243ca6/evidence.tar.zst` |
| Archive SHA256 | `c9b09cbeeab2ecf0fd1e1bc477e18faa700616065d6ff1edc7edf8bb9e9f37ef` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/continuous__preview-descriptors-11243ca6/MANIFEST.tsv` |

Restore any offloaded file: `git checkout afe9b289bbc0f958636cdcfdf05deeccccdbbfb0 -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
