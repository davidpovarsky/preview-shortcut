# preview-shortcut · מפת קוד וקטלוג מאגר

<!-- code-atlas-live-sync-20261221 -->
## קטלוג חי לענף הנוכחי (`feature/shared-presentation-native-20261203`)

- **מאגר:** `davidpovarsky/preview-shortcut` · **ענף:** `feature/shared-presentation-native-20261203` · **בסיס מסונכרן:** `3c8e19cb2c33` · **תאריך סנכרון:** `2026-12-21`
- **סה״כ נתיבים במעקב (אחרי ניקיון):** `117` · **תיקיות קוד:** `5`
- **קבצי הקטלוג החי:** [תיקיות מימוש](.github/code-atlas/current/MODULES.md) · [עץ מלא](.github/code-atlas/current/TREE.txt) · [מפתח נתיבים](.github/code-atlas/current/paths.tsv) · [הצהרות קוד](.github/code-atlas/current/symbols.tsv)
- **כללי נקיות וראיות:** [`EVIDENCE_ARCHIVE.md`](EVIDENCE_ARCHIVE.md) · [`.github/workflows/evidence-hygiene-guard.yml`](.github/workflows/evidence-hygiene-guard.yml)

### עץ ברמה העליונה (feature/shared-presentation-native-20261203)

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
  src/  (98)
  test/  (3)
  tsconfig.json
  vite.config.ts
  yarn.lock
```

### התפלגות נתיבים (feature/shared-presentation-native-20261203)

| סוג משוער | כמות | דוגמאות |
|---|---:|---|
| מימוש | 85 | `scripts/export-presentation.mjs` · `src/actions.ts` |
| משאבים ונכסים | 19 | `.gitignore` · `LICENSE` |
| תיעוד | 6 | `AGENTS.md` · `CLAUDE.md` |
| בנייה וכלים | 4 | `.github/FUNDING.yml` · `.github/workflows/evidence-hygiene-guard.yml` |
| בדיקות | 3 | `test/generic-card.test.ts` · `test/metadata.test.ts` |
<!-- /code-atlas-live-sync-20261221 -->

## לפני כתיבה ובדיקות

1. בדקו את הענף ואת השינויים המקומיים (`git status --short --branch` ו־`git rev-parse HEAD`).
2. קראו את `AGENTS.md` / `CLAUDE.md` ואת `EVIDENCE_ARCHIVE.md` לפני הוספת קבצים.
3. שמרו על הפרדת Upstream/Downstream; אל תשמרו ראיות, לוגים או `.xcresult` בתוך המאגר (שמרו תחת `/mnt/development/projects/agent-evidence/preview-shortcut/` או `.reports/`).
4. ודאו שכל קובץ קוד חדש רשום ב־`Package.swift` / `.xcodeproj` / מניפסט הבנייה המתאים.
