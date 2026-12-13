# Cherri · תצוגה מקדימה

[תיקיות מימוש](.github/code-atlas/MODULES.md) · [עץ מלא](.github/code-atlas/TREE.txt) · [מפתח נתיבים](.github/code-atlas/paths.tsv) · [הצהרות נבחרות](.github/code-atlas/symbols.tsv)

**בחירת גרסה** · המדריך להלן מתייחס לענף ברירת המחדל `main`. לפני עריכה השוו את ענף העבודה ואת מזהה הגרסה. המפה מתעדת את מבנה הפרויקט ואינה מעניקה הרשאות כתיבה.

**davidpovarsky/preview-shortcut** · [עץ הגרסה](https://github.com/davidpovarsky/preview-shortcut/tree/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/) · 522 נתיבים

`main` · `917c2ed2b9b119d006d0d5f304f95438b5f0b0b2`

מקור ההשוואה — [electrikmilk/preview-shortcut](https://github.com/electrikmilk/preview-shortcut/tree/afe62482b3a737278319632509e524d97ea1852f) · afe62482b3a737278319632509e524d97ea1852f

## משימה לדוגמה · הצגת פרמטר של פעולה

| תפקיד | מקום בעץ | דוגמה או הצהרה | השוואת הדוגמה |
|---|---|---|---|
| אתחול | [`src/main.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/main.ts) | ↩ [Window](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/main.ts#L41) | נתיב משותף שהשתנה |
| פרמטרים | [`src/action-parameters.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/action-parameters.ts) | ↩ [Slot](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/action-parameters.ts#L21) | ללא התאמה במקור |
| תצוגות לפעולות | [`src/actions`](https://github.com/davidpovarsky/preview-shortcut/tree/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/actions) | [`src/actions/url.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/actions/url.ts) [URLParameters](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/actions/url.ts#L5) | זהה למקור |
| פריסה | [`src/action-layout.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/action-layout.ts) | ↩ [LayoutAction](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/action-layout.ts#L3) | ללא התאמה במקור |
| בדיקת פריסה | [`test/action-layout.test.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/test/action-layout.test.ts) | ↩  | ללא התאמה במקור |

בדקו פעולה מוכרת ופעולה חסרת תיאור. הטמעה באתר נעשית ב־cherrilang.org אחרי אימות התוצר.

## איפה משלבים שינוי

| תפקיד | מקום בעץ | דוגמה או הצהרה | השוואת הדוגמה |
|---|---|---|---|
| אלמנט מארח | [`src/element.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/element.ts) | ↩ [renderElement](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/element.ts#L1) | זהה למקור |
| ברירת מחדל | [`src/generic-card.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/generic-card.ts) | ↩ [GenericParameterEntry](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/generic-card.ts#L13) | ללא התאמה במקור |
| ניווט | [`src/panel-navigation.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/panel-navigation.ts) | ↩ [PanelKind](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/panel-navigation.ts#L2) | ללא התאמה במקור |
| מטא־נתונים | [`src/metadata.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/metadata.ts) | ↩ [ExternalActionMetadata](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/metadata.ts#L5) | ללא התאמה במקור |

הטבלה מתארת סדר בדיקה מומלץ. הדוגמאות בתיקיות הן נקודות עיון. התאימו את השינוי למחלקה או לממשק הקיימים לאחר בדיקת הקריאות והבעלות.

## לפני כתיבה ובדיקות

1. בדקו את הענף ואת השינויים המקומיים. קראו את הוראות המאגר והוראות התיקיות החלות על הקובץ. [`AGENTS.md`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/AGENTS.md)
2. השוו את שורות היעד למקור ולהיסטוריה. שמרו את קוד המקור ואת החוזים הקיימים. הרחבה מקומית שייכת לשכבת הפורק. נתיב חדש או שונה אינו הוכחת בעלות.
3. ודאו שהקובץ נכלל ביעד, בחבילה או ברישום הנכון. [`package.json`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/package.json)
4. התחילו בבדיקה הקרובה לפעולה, שחזרו את המקרה המקורי והוסיפו מקרה גבול. [`test/action-layout.test.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/test/action-layout.test.ts) · [`test/metadata.test.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/test/metadata.test.ts) · [`test/generic-card.test.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/test/generic-card.test.ts) · [`test/presentation.test.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/test/presentation.test.ts) · [`test/token-string.test.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/test/token-string.test.ts)
5. ודאו שההפרש כולל רק את השינוי שלכם. תעדו גרסה, קבצים ובדיקות בפועל.

```sh
git status --short --branch
git rev-parse HEAD
git log -5 --oneline -- "src/main.ts"
git diff --check
```

## עץ ברמה העליונה

```text
  .github/  (6)
  AGENTS.md
  docs/  (332)
  package.json
  presentation/  (2)
  scripts/  (4)
  src/  (110)
  test/  (59)
```

## אינדקס לפי שמות ונתיבים

| סוג משוער | כמות | דוגמאות |
|---|---:|---|
| בנייה וכלים | 12 | [`yarn.lock`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/yarn.lock) · [`package.json`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/package.json) |
| מימוש נוסף | 90 | [`src/main.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/main.ts) · [`src/element.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/element.ts) |
| מסכים ותצוגה | 6 | [`src/action-layout.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/action-layout.ts) · [`src/presentation.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/presentation.ts) |
| מודלים וחוזים | 1 | [`src/actions/get-type.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/actions/get-type.ts) |
| רכיבי ממשק | 2 | [`src/generic-card.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/generic-card.ts) · [`src/style.css`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/style.css) |
| ניווט ופעולות | 1 | [`src/panel-navigation.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/src/panel-navigation.ts) |
| בדיקות | 59 | [`test/action-layout.test.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/test/action-layout.test.ts) · [`test/metadata.test.ts`](https://github.com/davidpovarsky/preview-shortcut/blob/917c2ed2b9b119d006d0d5f304f95438b5f0b0b2/test/metadata.test.ts) |

העץ משקף את גרסת המקור שלפני הוספת המדריך. הסיווג האוטומטי הוא כלי איתור. סימוני ההצהרות נלקחו מסריקה טקסטואלית של קובצי מפתח לפי מזהה Git. היקף הבדיקות במדריך הוא המלצה בלבד.
