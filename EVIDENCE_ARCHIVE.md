# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-aggrandizement-types-67096aab` |
| Parent commit | `d5694a841b6c1267ea42f1e3bb67df56e147f9d3` |
| Files offloaded | 110 (1,108,503 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-aggrandizement-types-67096aab/evidence.tar.zst` |
| Archive SHA256 | `eea83e468fe1546884a679fe3cfb94010ca2c7f2cb96fe47358505b62ed61c26` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-aggrandizement-types-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout d5694a841b6c1267ea42f1e3bb67df56e147f9d3 -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
