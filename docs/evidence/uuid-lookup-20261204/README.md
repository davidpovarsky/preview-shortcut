# Preserve UUID lookup when a parameter shadows a method name

An action parameter named `hasOwnProperty` could stop the whole preview from
rendering. `getActionByUUID` called that field as a function while looking for
a producer's own UUID. A string, Boolean or null value therefore caused a
`TypeError`. The failure also occurred when the shadowing field belonged to an
unrelated earlier action. The action-count header remained, while no cards
survived the failed construction.

The lookup now calls `Object.prototype.hasOwnProperty` with the original
parameter object. Missing/null parameter objects retain the previous no-match
behavior. The production change replaces one predicate and removes its
now-unneeded type-ignore comment; reversing those exact bytes reconstructs the
entire previous renderer. UUID comparison, identifier normalization, scan order
and action-definition selection are unchanged. The authored parameter remains
ordinary source data, including its original type and value.

## Source and scope

- Parent: `0f83ce4aff21f85f30c317cfdca410609426d880`.
- Implementation: `454cbb3ab12fae5f7544c69a96478ac2096c2e07`.
- Tree: `531d92fbfce375a3685317e64eecd763c958937c`.
- Product: `src/render.ts`, only `getActionByUUID`.
- New opt-in test: `test/browser-uuid-lookup.mjs`.

No reference codec, action catalog, metadata registry, renderer grouping,
compiler or native application source changed. The two implementation bodies
and all 232 Git leaves were read back from the canonical publication and
matched the qualified source. The execution records retain their original
parent and working-tree overlay; the later implementation commit is not
substituted into those records.

## Actual focused qualification

One qualification ran on 2026-12-04 from 14:59:18.177280 to
14:59:33.947023 UTC. The same eight distinct case identities exercised the
original renderer and public reload API in Chromium 158.0.8127.0.

| Case | Original parent | Candidate |
| --- | --- | --- |
| Ordinary producer reference | PASS | PASS |
| Producer parameter contains a string named `hasOwnProperty` | FAIL | PASS |
| Producer parameter contains Boolean false with that name | FAIL | PASS |
| Producer parameter contains null with that name | FAIL | PASS |
| An unrelated preceding action contains the shadowing field | FAIL | PASS |
| Reload replaces the document with a shadowing-field document | FAIL | PASS |
| An earlier action has no parameter object | PASS | PASS |
| Producer has no known action definition | PASS | PASS |

The five original failures reached the real renderer and retain their original
`TypeError`, empty card list and three/four-action header observations. The
candidate passed all eight cases with zero page errors. These are eight cases
compared across two revisions, not sixteen independent cases. The earlier
five-observation intake is separate and adds no qualification count.

Each candidate checks the complete workflow JSON, original action order and
UUIDs, real three/four-card counts, Nothing, source/catalog immutability, exact
reference label and href, known producer icon or original unknown-producer
fallback, and empty diagnostics. Reload also checks that the previous cards
were detached. Hebrew, decomposed Unicode and emoji remain exact source data.
The opaque parameter is preserved even when an existing specialized card does
not display every extra field; this work does not claim universal field
visibility.

TypeScript checking, the production build and shared-presentation export all
exited successfully. Both shared export files are byte-identical to the
existing metadata. All 231 baseline and 232 candidate source files, plus 22
bound inputs, remained unchanged before and after the run. The ten original
command streams are retained. No previously accepted test suite was replayed.

The ordinary-reference control screenshots are byte-identical. A separate
candidate screenshot shows the unrelated opaque action, its original field
and raw payload, the producer/reference cards and Nothing with the true count
of four. These retained images were read after execution; no additional
capture was performed.

## Evidence boundaries

The browser executed the Vite development source renderer. The production
distribution was built separately and was not executed. Exact href/display
preservation is not link-activation or navigation acceptance. There is no new
compiler, source-map, Safari, screen-reader, full RTL, native Apple, benchmark,
combined integration or deployment claim.

Source/driver review was completed independently before execution. A second
reviewer read the original results without replay: 495 files, both full source
maps, the 22 bound inputs, ten command streams, 18 actual snapshots and all
three screenshot hashes. Two distinct retained images were viewed. The remote
canonical publication readback is separate owner verification, not an extra
execution by that reviewer.

The private evidence archive contains 48 originals and its inventory. Every
member and the archive bytes were verified locally, and the coordinator
provided the successful durable-save receipt. Raw receipts, DOM observations,
screenshots and full review reports remain separate from these two public
authored summaries. The adjacent JSON records the exact identities, evidence
hashes and custody attribution while preserving all original baseline outcomes.
