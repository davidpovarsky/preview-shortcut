# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `final/preview-catalog-consumer-af233cf2` |
| Parent commit | `7e3804fabe22f4dff4f48bbf6986f75fba6a990a` |
| Files offloaded | 203 (9,592,162 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/final__preview-catalog-consumer-af233cf2/evidence.tar.zst` |
| Archive SHA256 | `6d05a805af7d8cc8993d62a60078e8ab2898cab1a771283395f45d861ff4a56e` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/final__preview-catalog-consumer-af233cf2/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 7e3804fabe22f4dff4f48bbf6986f75fba6a990a -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
