# Typed List values in the original Preview Shortcut renderer

The List action now uses the existing typed-field projection and tree widget for nested Dictionary and Array cells. Known text, scalar and reference cells continue through the original value renderer. A malformed, keyed or opaque List row remains visible as its complete JSON beside healthy siblings. An unsupported `WFItems` container uses the existing whole-action fallback and diagnostic.

## Canonical implementation and scope

Implementation: `294f0306bb8cd75d2fc7a3ec0b5ee92262f638c9`, tree `a1f9323d01c1335a3f5bdaa2468fbfc016d5a492`, on `supplementary/preview-list-values-67096aab`. Its parent is the frozen dictionary delivery `21c1595d8bc88fdd66c2224b31198d8425378f1d`. The equivalent local implementation is `db27bd58cfe41ba335c97485334ecc5750477252`; both implementation trees are byte-identical.

Only `src/actions/list.ts` and the new `test/browser-list-values.mjs` change in the implementation. The dictionary helper, original tree widget, value and token renderer, action registry, generated presentation data, compiler, native app, pins and deployment are unchanged. The List footer now reports `0 items`, `1 item` and plural item counts accurately. Existing nested-tree wording remains inherited.

## Actual qualification

The one qualification ran from **2026-12-04 10:46:54 UTC to 10:47:06 UTC**, using the retained original Vite/Framework7 stack and actual Chromium `158.0.8127.0`. TypeScript checking, the original production build and the original presentation exporter all exited `0`. Both generated presentation files are byte-identical to the frozen inputs.

The same eight browser cases ran against the clean original `21c1595d` and the candidate source overlay. The original exited `1` with seven failing cases and one passing compatibility control. The candidate exited `0` with eight passing cases, no skipped case and no page error.

| Exact test identity | Original | Candidate |
| --- | --- | --- |
| `list-values/original-text-and-typed-reference-controls` | PASS | PASS |
| `list-values/canonical-and-legacy-nested-dictionaries` | FAIL | PASS |
| `list-values/nested-array-rich-values` | FAIL | PASS |
| `list-values/booleans-zero-and-empty-text` | FAIL | PASS |
| `list-values/opaque-row-and-value-preservation` | FAIL | PASS |
| `list-values/malformed-row-isolation` | FAIL | PASS |
| `list-values/empty-list-count` | FAIL | PASS |
| `list-values/unsupported-items-container-fallback` | FAIL | PASS |

Each case checks the serialized input JSON, shared catalog, all three real action cards, action indices, producer/List UUIDs and the visible Nothing card with the true `3 actions` count. The nested cases click the original tree controls and scroll both single-wrapper and Legacy-wrapper leaves into the original List scrollport; the retained rectangles prove the leaves intersect that scrollport. Opaque rows are compared against their complete original JSON. Boolean false, numeric zero, empty text, Hebrew/emoji token ranges, reference properties/coercions and producer links are covered in the List path.

The original text/reference control screenshot has the same SHA-256 in both runs: `963dd7f7971aeb5d209fd964ea13d36c3efeaa3e2b7ae4746016a658bfabc12e`. The nested candidate screenshot was also visually inspected: real expanded List leaves, the inherited scrollable List, all three cards and Nothing remain visible. Screenshots describe those saved states, not every possible viewport or native interface.

## Evidence and custody

- `originals/qualification01/result.original.json`: `fcadf3e9106101e17d1bea7bfa0db7cd0f208c84a57d1edf581b6f6719660629`.
- Baseline browser result: `121b5dde3ab0a70c2b4a12761119d6ccf68241b668ee84b63576fb3f0ab9888c`.
- Candidate browser result: `97a47a23d95468e52a26324f6e71e7813a754571996f641c0ebc72c027146b2a`.
- The original intake, source-shape binding, driver, input manifest, every command stream and independent source/execution reviews are retained verbatim. `original-inventory.json` binds each copied original to its retained path and hash.
- `canonical-source-binding.json` links the exact tested overlay bytes to the canonical implementation. Original receipts retain their actual base commit, dirty status, failures and timestamps; those fields were not rewritten after publication.
- All 160 baseline and 161 candidate input file memberships and byte hashes were read back against the original before/after snapshots. The build output inventory describes local artifacts; no deployment is claimed.
- The four original PNGs stay private at `/mnt/development/projects/evidence/cherri-preview-list-values-67096aab-20261204/`, with local originals retained too. `originals/media-custody.original.json` records exact byte readback, sizes and private file modes. No raster or archive is included in this text evidence child.

## Boundaries

The synthetic wire specimens follow five exact original compiler-source files at `06bc39dd245e7fafb4f641d6eb8035bec01b23cb`. Malformed and opaque specimens are explicit controls, not claimed compiler outputs. This qualification does not execute the compiler, rebuild iOS, establish Apple Shortcuts runtime acceptance or change source editing. It does not rerun or count the previously accepted dictionary or shared-renderer suites.

Ownership was refreshed through primary context revision 369, Asana, Git branches, live Windows checkouts/processes and Heartbeat before mutation. Scope ownership is recorded in Asana comment `1221163425615979`. Primary retains adoption, final integration gates, pins and deployment. The dictionary branch and its original evidence remain frozen.
