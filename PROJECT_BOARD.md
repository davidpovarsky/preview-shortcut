# Project Board

This is a living working-memory document for this repository.
It is intentionally lightweight. Humans and coding agents should update it when useful discoveries, ideas, plans, optimizations, problems, or follow-up work arise during normal development.
Do not turn this into a duplicate issue tracker or a dump of temporary thoughts.

## Inbox

Quick captures that still need classification.

## Ideas & Opportunities

Potential improvements, features, optimizations, or architectural ideas.

## Discoveries & Tips

Useful technical discoveries, undocumented behavior, shortcuts, implementation tricks, platform behavior, or reusable knowledge discovered while working.

## Experiments / Investigations

Things worth testing or researching before deciding whether to implement them.

## Open Questions

Important unresolved questions or uncertainties.

## Planned / Todo

Concrete work that is worth doing but is not part of the current task.

Use Markdown checkboxes where useful:

- [ ] Example item

## Done

Completed items that are still useful to retain because they document an important decision, discovery, or implementation.

Example:

- [x] Example improvement
  - Implemented: YYYY-MM-DD
  - Commit/PR: ...
  - Notes: ...

## Archive

Older completed/superseded items that still have historical value.

## Integration notes

- Supplementary renderer branches based on the archived main lineage do not contain the current main CI workflows or repository instructions. Preserve those main changes when combining component branches; component source qualification alone does not qualify the combined renderer.
- Framework7 resolves tab links across the document, while action UUIDs belong to individual workflows. Keep dialog tab targets globally unique and resolve action references within their owning preview.

- Direct reference envelopes need one shared recognition rule for values, dictionary fields and action connectors. Accept complete Legacy, WFTextTokenAttachment and WFVariableAttachment envelopes; keep unknown markers, extra fields and malformed payloads whole. Component-specific display expectations must be reconciled when opaque rendering is integrated, and verified on the actual combined source.

- Browser suites for this library must install their root test document through Vite's configureServer pre-hook. There is no product index.html, and middleware appended after createServer runs after Vite's 404 fallback. Use test/helpers/browser-test-host.mjs so page navigation reaches the real Vite module origin without changing any fixture, assertion or renderer.


## Reference inventory — 2026-12-05

- Implemented shared Details/Variables occurrence inventory on source bae5b2aa: nested typed references, source paths, canonical group context, explicit ambiguous producers, and scoped keyboard navigation. Existing named-variable controls preserved. Twelve distinct browser cases passed across four bounded executions; original failures retained. See docs/evidence/reference-inventory-20261205.
- Packaging correction: the full original build output includes both dist/main.mjs and dist/main.js; all declared targets exist. The earlier missing-file diagnosis used a truncated log and is withdrawn. Qualify the actual packed-package consumer separately; no configuration repair is justified by that report.

## Action and group navigation — 2026-12-05

- Implemented searchable Details outline with every original action index, canonical group/branch/end context, safe folding and explicit structural diagnostics. Search retains enclosing diagnostic rows and restores collapse choices. Scoped keyboard navigation reuses the existing helper. See docs/evidence/action-outline-20261205 for bounded actual DOM/build evidence and preserved failures; primary integration remains open.


## 2026-12-06 — Current V2 carrier consumer gap

- Actual original compiler a3b2e5a6 output revealed two shared renderer gaps: an unnamed ActionOutput displayed undefined, and the explicit Type=Variable conditional input wrapper was rendered raw. Keep the exact original source/output fixture; fix only value.ts label fallback and strict known wrapper recognition.
- Preserve authored labels and all unknown/mismatched wrapper data. Original If/Date implementation, source maps, catalog, reference-index and panel behavior remain unchanged. The new packed-browser causal checks and site consumption qualify this delta; original compiler/native execution and older broad component cohorts are separate evidence.

- The same actual packed case also exposed lost inline-reference navigation: renderActionHeader serialized its live child nodes. Preserve the identical item-title markup using the original nodes so the existing scoped pointer/keyboard listener survives. Retain the failed7909305a and unique-target diagnosticd464eccd; no replacement navigation engine.


## 2026-12-06 UTC — Authored empty values in actual catalog consumers

An explicit empty title in the retained Shortcuts7 workflow was shown as the missing-value placeholder `title` by the card, while the original Parameters explorer displays `""`. The isolated value renderer now marks explicit raw and known token-string emptiness consistently, with the accessible label Empty text. Undefined/null placeholders and opaque envelopes retain their original behavior. The original Shortcuts, Freeform and Preview.app workflows are reused byte-for-byte for bounded consumer checks; native enum/runtime gates remain separate. Candidate qualification is in progress.


## 2026-12-06 — explicit empty text qualified

Source e75798ab preserves authored empty text in action cards. Original package 641445b2 passed the five new browser controls on the retained Shortcuts, Freeform and Preview graphs; the actual baseline defect and the initial test-host correction remain recorded. See docs/evidence/empty-text-catalog-20261206. Site consumer adoption is tracked separately; Apple native enum/runtime gates remain open.

## 2026-12-06 UTC — Canonical catalog consumption in shared cards

The current compiler exports 674 callable/construct records for 558 normalized identifiers. The new shared adapter projects that original version-2 data into the existing card/Details/reference metadata path. Seventy-nine identifiers have aliases, so conflicting titles and labels are omitted explicitly instead of selecting an arbitrary alias. The original identifier remains visible when no common title exists. No icon, Apple identity or native runtime result is inferred. Source and new focused controls are isolated; qualification and site adoption are pending under task1221204689952169. Original three-family workflow bytes remain unchanged.

Source6e346d0 is qualified by twelve focused portable methods and six actual browser consumers (40 original actions/33 producer edges, zero page errors). Original package2ce6e8b8 and receipt a31e83e5 are retained; the previous package's seven raw Shortcuts titles remain a causal failure receipt. Details and original graph preservation pass. See docs/evidence/canonical-catalog-20261206. Root-owned host adoption remains pending. The retained RTL screenshot confirms a separate compact-card gap: full AppIntentDescriptor values dominate the generic cards; retain opaque/mismatched data if addressing it later.

## 2026-12-07 — Exact App Intent descriptor cards

The full canonical AppIntentDescriptor can dominate a generic action card even when it exactly repeats the complete registered catalog identity. The shared card now uses a native details/summary disclosure only for exact declared identifiers and exact stored fields/types. Catalog aliases must agree; field absence, false and true stay distinct. Unknown fields, mismatches, accessor/inherited data and host-only metadata remain expanded. The full original Parameters explorer and workflow data stay unchanged. Predecessor uncommitted source is preserved; source qualification and five new packaged browser cases are tracked in task1221233512454873.

Source ac789b82 and test interaction correction f353a8f3 are qualified by 21 portable methods and five distinct new packaged Chromium cases across the preserved initial four-pass/one-failure execution and one focused pass. Exact package1038cf90, original capacity/CSS/lazy-disclosure diagnostic outcomes and screenshots are recorded in docs/evidence/exact-app-intent-descriptors-20261207. No original test/fixture changed. Independent integration and host adoption remain open.


## 2026-12-07 — Complete input summaries at narrow widths

The real 390px RTL site screenshot exposed internal clipping in the Receive card: the complete 23-value input summary occupied a 2088px nowrap line inside a 299px title. Document overflow checks alone did not detect this hidden text. A new actual packaged-browser geometry control records the original failure at390RTL/320LTR and for opaque Hebrew input labels. The scoped input-header stylesheet permits wrapping and bounds the value box; all raw data, renderer logic, other action-header styles and earlier tests stay unchanged. Candidate package/browser qualification is pending under task1221236899153870.

Source 9ba2ef13 is qualified by three new actual packaged-browser cases: the original package fails all three geometry controls, while the candidate passes all three with full labels visible and raw values unchanged. All original tests and fixtures remain byte-identical. Package 0a8bc58b changes only 197 stylesheet bytes among 102 package files; every JavaScript byte remains exact. Actual screenshots and original failure/build/candidate receipts are in docs/evidence/header-wrap-20261207. Independent integration and consumer publication remain open.


## 2026-12-07 — Complete action titles and parameter labels

The actual website exposed card text clipping that document overflow checks missed. Source a5c9adf8 adds a scoped wrapping rule for ordinary action/parameter item-title containers. The same three new packaged-browser cases preserve the original 320 LTR/RTL title failures and the existing 390 RTL pass; candidate package 83092970 passes all three with raw data and all 101 non-CSS package members unchanged. Closed native details need an explicit visibility exclusion when measuring text ranges; the first measurement failure remains preserved. See docs/evidence/title-label-wrap-20261207. All 56 pre-existing test/fixture files stay exact. Actual website adoption and narrower Voice Memos labels remain open under task1221245448745058; component qualification is not publication.


## 2026-12-08 - Recovered numeric conditional fixes

- The accepted zero and numeric Between components (PR26/PR27) were absent from the integrated PR40 source: its complete conditional renderer still matched the original baseline. The isolated integration restores the original one-guard zero change and four-line upper-operand change, plus both unchanged original drivers and public evidence summaries. All existing renderer inputs, lifecycle, byte decoder, parameter explorer, title wrapping and prior tests are preserved.
- Historical qualification remains attributed to its original sources and private archives. Combined-source and packaged-consumer qualification must be recorded separately before host adoption; the historical diagnostic workflow is not Apple runtime acceptance.
