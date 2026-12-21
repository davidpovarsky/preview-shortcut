# Evidence archive

This repository holds product code, tests and real documentation only.
Agent evidence, validation captures, QA run outputs and logs are stored outside the code repository.

| | |
|---|---|
| Enforcement date | 2026-12-21 |
| Branch | `supplementary/preview-metadata-registry-67096aab` |
| Parent commit | `22d358d3db23dbb8f6874bd7b3cedd71d77766cc` |
| Files offloaded | 106 (1,085,443 bytes) |
| Server archive | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-metadata-registry-67096aab/evidence.tar.zst` |
| Archive SHA256 | `4dfc18d5094d114e5dc32d0d6b0d17ca20d7f289471b0d1d20cdad0342d60f29` |
| Manifest | `/mnt/development/projects/agent-evidence/repo-offload-20261221/preview-shortcut/supplementary__preview-metadata-registry-67096aab/MANIFEST.tsv` |

Restore any offloaded file: `git checkout 22d358d3db23dbb8f6874bd7b3cedd71d77766cc -- <path>` (history is unchanged), or extract the archive.

Files referenced by code, scripts, CI workflows, Xcode/SPM/build manifests or agent instructions,
team docs (`ai-team`), license/provenance files, top-level guides and every path that exists in the
upstream project are kept in place.

New evidence and logs: write them to `/mnt/development/projects/agent-evidence/preview-shortcut/<task>/` or to the
untracked `.reports/` folder of your worktree, and reference them from Asana by path and SHA256.
`.gitignore` and `.github/workflows/evidence-hygiene-guard.yml` (on both `pull_request` and `push`) enforce this.

See [`CODE_ATLAS.md`](CODE_ATLAS.md) and `.github/code-atlas/current/` for the live repository catalog.
