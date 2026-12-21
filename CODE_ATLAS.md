# preview-shortcut · מפת קוד וקטלוג מאגר

<!-- code-atlas-live-sync-20261221 -->
## קטלוג חי לענף הנוכחי (`next/preview-action-parameters-4343abda`)

- **מאגר:** `davidpovarsky/preview-shortcut` · **ענף:** `next/preview-action-parameters-4343abda` · **בסיס מסונכרן:** `19de4b4c8af8` · **תאריך סנכרון:** `2026-12-21`
- **סה״כ נתיבים במעקב (אחרי ניקיון):** `169` · **תיקיות קוד:** `7`
- **קבצי הקטלוג החי:** [תיקיות מימוש](.github/code-atlas/current/MODULES.md) · [עץ מלא](.github/code-atlas/current/TREE.txt) · [מפתח נתיבים](.github/code-atlas/current/paths.tsv) · [הצהרות קוד](.github/code-atlas/current/symbols.tsv)
- **כללי נקיות וראיות:** [`EVIDENCE_ARCHIVE.md`](EVIDENCE_ARCHIVE.md) · [`.github/workflows/evidence-hygiene-guard.yml`](.github/workflows/evidence-hygiene-guard.yml)

### עץ ברמה העליונה (next/preview-action-parameters-4343abda)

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
  src/  (107)
  test/  (38)
  tsconfig.json
  vite.config.ts
  yarn.lock
```

### התפלגות נתיבים (next/preview-action-parameters-4343abda)

| סוג משוער | כמות | דוגמאות |
|---|---:|---|
| מימוש | 94 | `scripts/export-presentation.mjs` · `scripts/validate-project-board.sh` |
| בדיקות | 38 | `test/action-layout.test.ts` · `test/browser-action-outline.mjs` |
| משאבים ונכסים | 19 | `.gitignore` · `LICENSE` |
| בנייה וכלים | 8 | `.github/FUNDING.yml` · `.github/preview-ci/owned_source_process.py` |
| תיעוד | 7 | `AGENTS.md` · `CLAUDE.md` |
| מסכים וממשק | 3 | `scripts/qualify-built-preview.mjs` · `scripts/qualify-combined-preview.py` |
<!-- /code-atlas-live-sync-20261221 -->

## לפני כתיבה ובדיקות

1. בדקו את הענף ואת השינויים המקומיים (`git status --short --branch` ו־`git rev-parse HEAD`).
2. קראו את `AGENTS.md` / `CLAUDE.md` ואת `EVIDENCE_ARCHIVE.md` לפני הוספת קבצים.
3. שמרו על הפרדת Upstream/Downstream; אל תשמרו ראיות, לוגים או `.xcresult` בתוך המאגר (שמרו תחת `/mnt/development/projects/agent-evidence/preview-shortcut/` או `.reports/`).
4. ודאו שכל קובץ קוד חדש רשום ב־`Package.swift` / `.xcodeproj` / מניפסט הבנייה המתאים.
