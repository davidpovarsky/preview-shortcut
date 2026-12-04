# Generic Dictionary and Array parameters in Preview Shortcut

Generic action parameters now render explicit Dictionary and Array envelopes through the existing typed-field decoder and original website tree widget. Both the canonical single wrapper and original Legacy double wrapper are supported. Unknown wrapper fields, unsupported serialization and malformed values remain visible as their complete original JSON. A malformed parameter no longer aborts the entire shortcut preview.

Implementation: `e247ac638823870843925571dc5f9a2ac79f137d`, tree `241522d86310051763787cfed3f5ccf613ea8b11`, on `supplementary/preview-generic-values-67096aab`. Its parent is the frozen Boolean accessibility delivery `faf46b12b87ac9862da0435dbc1f5d1e488435ce`.

## Source changes

Only `src/value.ts`, `src/render.ts` and the new `test/browser-generic-values.mjs` change in the implementation. The original dictionary helper, List action, token/reference codec, shared action catalog and generated presentation files are reused without modification.

The generic renderer accepts a specialized tree only when the existing decoder validates its serialization envelope. It preserves a complete opaque envelope as text instead of guessing from a nested property name. The tree widget now selects its children branch before rendering a leaf value, avoiding work that previously constructed and discarded the same nested subtree. The `renderDictionary` input type widens to `unknown[]` to match the existing validated projection; that function's runtime body is unchanged.

## Actual qualification

The one qualification ran on **2026-12-04, 11:36:37–11:36:51 UTC**. TypeScript checking, the original production build and the original presentation exporter all exited `0`. Both exported presentation files matched the frozen inputs byte for byte.

The same nine distinct browser cases ran on the clean frozen parent and the candidate source overlay using actual Chromium `158.0.8127.0`, the original Vite stack and Framework7 controls. The baseline had seven causal failures and two passing compatibility controls. The candidate passed all nine, with zero skipped cases and zero page errors. Browser acceptance used the original source modules through the Vite development server. The production build passed separately; its dist bundle was not browser-tested in this qualification.

| Exact test identity | Original | Candidate |
| --- | --- | --- |
| `generic-values/canonical-dictionary` | FAIL | PASS |
| `generic-values/original-legacy-dictionary-control` | PASS | PASS |
| `generic-values/nested-array-rich-values` | FAIL | PASS |
| `generic-values/opaque-wrapper-preservation` | FAIL | PASS |
| `generic-values/malformed-container-isolation` | FAIL | PASS |
| `generic-values/unsupported-serialization-remains-opaque` | FAIL | PASS |
| `generic-values/empty-containers` | FAIL | PASS |
| `generic-values/reference-and-text-controls` | PASS | PASS |
| `generic-values/nested-containers-render-once` | FAIL | PASS |

Every candidate case preserves the serialized input, shared catalog, three fixture actions, their indices and UUIDs, the visible Nothing action and the true `3 actions` count. The mixed-token and reference cases check Hebrew/emoji UTF-16 ranges, authored literal text, content type modifiers and producer links. Opaque values are compared against their complete original JSON, and authored HTML remains text. The nested Array case clicks the original tree controls and makes both nested dictionary leaves visible.

A six-level Legacy nesting control allocates **64 tables in the baseline and one in the candidate**, while retaining the same seven DOM rows and depths zero through six. A temporary observer delegates every allocation to the browser's original `createElement` and restores that function in `finally`. This is one bounded traversal check, not a compiler benchmark. DOM row membership is distinct from the separate expansion/visibility check.

The original Legacy compatibility screenshot is byte-identical in both runs: `7f6a5ca3fa43c4e45dd9fde6191bf948be8dc0e1b2868ca0732f89b5564df85f`. The independent reviewer checked all four screenshot hashes and visually inspected the three unique saved images.

## Evidence and source binding

The qualification receipt is `fcac070a5f66563dc32a723318ef698af18d0a86ebf8d8aa3d8280fc53c7f696`. The baseline and candidate browser receipts are `6a42ed4608222f46e2fcdad5663b9045ef47a5733d381de8a2dba51fa0a8f803` and `67e628c2299eec8d11f5c1703bfcf9baf258ac8280b2c1bde76b41750253814f`.

The independent execution review verified all ten command streams, the 218 baseline and 219 candidate input memberships and before/after/live byte hashes, nine identical test identities, original encoder source blobs, generated metadata, raw preservation and screenshot bindings. The canonical implementation tree and all three changed files were read back from GitHub and match the tested source exactly.

The original receipts retain the actual `faf46b12` base, dirty candidate overlay, original failures and timestamps. Publication does not rewrite those records. The private archive retains 59 original files plus its inventory, including both independent reviews verbatim, all streams and PNGs, exact source and driver snapshots, and superseded pre-execution drafts labeled as unexecuted. Its SHA-256 is `98001c2796f2002301b121940e22d64ce6c183c174714188a4185012b543cfab`; all 60 members were read back and verified in private durable custody. This evidence child publishes only this README and `summary.json`, with exact hashes and boundaries.

The first exploratory intake used one synthetic Legacy-shaped control that omitted its inner serialization marker. That original receipt remains untouched. A separate source-bound probe and every qualification Legacy fixture use both markers from the original compiler encoding. The valid specimens follow `shortcutgen.go` and `language_typed_literal_adapter.go` at Cherri `06bc39dd245e7fafb4f641d6eb8035bec01b23cb`; malformed/opaque specimens are explicit synthetic controls. The generic action identifier is deliberately synthetic, not an asserted Apple action identifier.

## Boundaries

This delivery qualifies browser rendering. It does not execute the compiler, change source editing or language semantics, rebuild iOS, claim Apple Shortcuts runtime acceptance, change catalog or source pins, or deploy a site. Existing Dictionary, List, Boolean and native suites were not rerun or counted again. `src/main.ts` remains outside this scope. Primary integration retains adoption, final gates and deployment ownership.
