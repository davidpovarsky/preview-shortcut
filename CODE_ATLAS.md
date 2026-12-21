# preview-shortcut · מפת קוד וקטלוג מאגר

<!-- code-atlas-live-sync-20261221 -->
## קטלוג חי לענף הנוכחי (`supplementary/preview-reference-connections-67096aab`)

- **מאגר:** `davidpovarsky/preview-shortcut` · **ענף:** `supplementary/preview-reference-connections-67096aab` · **בסיס מסונכרן:** `5a553f413686` · **תאריך סנכרון:** `2026-12-21`
- **סה״כ נתיבים במעקב (אחרי ניקיון):** `133` · **תיקיות קוד:** `5`
- **קבצי הקטלוג החי:** [תיקיות מימוש](.github/code-atlas/current/MODULES.md) · [עץ מלא](.github/code-atlas/current/TREE.txt) · [מפתח נתיבים](.github/code-atlas/current/paths.tsv) · [הצהרות קוד](.github/code-atlas/current/symbols.tsv)
- **כללי נקיות וראיות:** [`EVIDENCE_ARCHIVE.md`](EVIDENCE_ARCHIVE.md) · [`.github/workflows/evidence-hygiene-guard.yml`](.github/workflows/evidence-hygiene-guard.yml)

### עץ ברמה העליונה (supplementary/preview-reference-connections-67096aab)

```text
  .github/  (3)
  .gitignore
  AGENTS.md
  CLAUDE.md
  EVIDENCE_ARCHIVE.md
  LICENSE
  README.md
  package.json
  presentation/  (2)
  scripts/  (1)
  src/  (101)
  test/  (16)
  tsconfig.json
  vite.config.ts
  yarn.lock
```

### התפלגות נתיבים (supplementary/preview-reference-connections-67096aab)

| סוג משוער | כמות | דוגמאות |
|---|---:|---|
| מימוש | 88 | `scripts/export-presentation.mjs` · `src/action-layout.ts` |
| משאבים ונכסים | 19 | `.gitignore` · `LICENSE` |
| בדיקות | 16 | `test/action-layout.test.ts` · `test/browser-boolean-accessibility.mjs` |
| תיעוד | 6 | `AGENTS.md` · `CLAUDE.md` |
| בנייה וכלים | 4 | `.github/FUNDING.yml` · `.github/workflows/evidence-hygiene-guard.yml` |
<!-- /code-atlas-live-sync-20261221 -->

## לפני כתיבה ובדיקות

1. בדקו את הענף ואת השינויים המקומיים (`git status --short --branch` ו־`git rev-parse HEAD`).
2. קראו את `AGENTS.md` / `CLAUDE.md` ואת `EVIDENCE_ARCHIVE.md` לפני הוספת קבצים.
3. שמרו על הפרדת Upstream/Downstream; אל תשמרו ראיות, לוגים או `.xcresult` בתוך המאגר (שמרו תחת `/mnt/development/projects/agent-evidence/preview-shortcut/` או `.reports/`).
4. ודאו שכל קובץ קוד חדש רשום ב־`Package.swift` / `.xcodeproj` / מניפסט הבנייה המתאים.
