# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `next/preview-variable-flow-4343abda` |
| Parent commit | `80c1881d56a2f403e0b585d0b5131c86bc022c6a` |
| Files offloaded | 187 (3,927,487 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/next__preview-variable-flow-4343abda/evidence.tar.zst` |
| Archive SHA256 | `375ab690e21ede9bb266d2e2514d0e9fd7e735dfd04fcab999e395c9b76fb1e0` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/next__preview-variable-flow-4343abda/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 80c1881d56a2f403e0b585d0b5131c86bc022c6a -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
