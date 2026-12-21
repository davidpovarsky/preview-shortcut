# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `agent/cherri-p10r15-preview-integrated-20261204` |
| Parent commit | `df1f3a34df7f136f8cc3e536f2b50e9aef5307e0` |
| Files offloaded | 138 (1,271,369 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/agent__cherri-p10r15-preview-integrated-20261204/evidence.tar.zst` |
| Archive SHA256 | `c9e98beced2ae391bc526d5a6ad3b93688cd6423223c8611b4ad42958c585687` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/agent__cherri-p10r15-preview-integrated-20261204/MANIFEST.tsv` |

Restore any offloaded file: `git checkout df1f3a34df7f136f8cc3e536f2b50e9aef5307e0 -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
