# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `final/preview-v2-carriers-af233cf2` |
| Parent commit | `b9e13793999165253e39be7f918b5d4dadf0eb75` |
| Files offloaded | 199 (9,574,180 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/final__preview-v2-carriers-af233cf2/evidence.tar.zst` |
| Archive SHA256 | `ea847f130679f542ceaa5a006a9eb2f472be6367fd3bba42ff048997fb907281` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/final__preview-v2-carriers-af233cf2/MANIFEST.tsv` |

Restore any offloaded file: `git checkout b9e13793999165253e39be7f918b5d4dadf0eb75 -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
