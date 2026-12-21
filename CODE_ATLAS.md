# preview-shortcut · מפת קוד וקטלוג מאגר

<!-- code-atlas-live-sync-20261221 -->
## קטלוג חי לענף הנוכחי (`agent/cherri-p10r15-preview-integrated-20261204`)

- **מאגר:** `davidpovarsky/preview-shortcut` · **ענף:** `agent/cherri-p10r15-preview-integrated-20261204` · **בסיס מסונכרן:** `df1f3a34df7f` · **תאריך סנכרון:** `2026-12-21`
- **סה״כ נתיבים במעקב (אחרי ניקיון):** `156` · **תיקיות קוד:** `7`
- **קבצי הקטלוג החי:** [תיקיות מימוש](.github/code-atlas/current/MODULES.md) · [עץ מלא](.github/code-atlas/current/TREE.txt) · [מפתח נתיבים](.github/code-atlas/current/paths.tsv) · [הצהרות קוד](.github/code-atlas/current/symbols.tsv)
- **כללי נקיות וראיות:** [`EVIDENCE_ARCHIVE.md`](EVIDENCE_ARCHIVE.md) · [`.github/workflows/evidence-hygiene-guard.yml`](.github/workflows/evidence-hygiene-guard.yml)

### עץ ברמה העליונה (agent/cherri-p10r15-preview-integrated-20261204)

```text
  .github/  (7)
  .gitignore
  AGENTS.md
  CLAUDE.md
  EVIDENCE_ARCHIVE.md
  LICENSE
  PROJECT_BOARD.md
  README.md
  package.json
  presentation/  (2)
  scripts/  (4)
  src/  (101)
  test/  (31)
  tsconfig.json
  vite.config.ts
  yarn.lock
```

### התפלגות נתיבים (agent/cherri-p10r15-preview-integrated-20261204)

| סוג משוער | כמות | דוגמאות |
|---|---:|---|
| מימוש | 89 | `scripts/export-presentation.mjs` · `scripts/validate-project-board.sh` |
| בדיקות | 31 | `test/action-layout.test.ts` · `test/browser-action-title-text.mjs` |
| משאבים ונכסים | 19 | `.gitignore` · `LICENSE` |
| בנייה וכלים | 8 | `.github/FUNDING.yml` · `.github/preview-ci/owned_source_process.py` |
| תיעוד | 7 | `AGENTS.md` · `CLAUDE.md` |
| מסכים וממשק | 2 | `scripts/qualify-built-preview.mjs` · `scripts/qualify-combined-preview.py` |
<!-- /code-atlas-live-sync-20261221 -->

## לפני כתיבה ובדיקות

1. בדקו את הענף ואת השינויים המקומיים (`git status --short --branch` ו־`git rev-parse HEAD`).
2. קראו את `AGENTS.md` / `CLAUDE.md` ואת `EVIDENCE_ARCHIVE.md` לפני הוספת קבצים.
3. שמרו על הפרדת Upstream/Downstream; אל תשמרו ראיות, לוגים או `.xcresult` בתוך המאגר (שמרו תחת `/mnt/development/projects/agent-evidence/preview-shortcut/` או `.reports/`).
4. ודאו שכל קובץ קוד חדש רשום ב־`Package.swift` / `.xcodeproj` / מניפסט הבנייה המתאים.
