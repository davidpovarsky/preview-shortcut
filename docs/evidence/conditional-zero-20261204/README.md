# Numeric zero in conditional previews

Numeric comparisons against `0` lost their operand in Preview Shortcut because
`renderConditional` tested `WFNumberValue` for truthiness. The one-guard change
now accepts `WFNumberValue === 0` as well. The original handling of positive
numbers, the string `"0"`, missing numbers, condition names, value rendering and
group structure remains unchanged.

Source implementation: `1943052735010326a80af82e9aae92b6c9ae1172`, isolated parent
`a164394e624697dde378e9abc1efb77fcb5a377f`. Only
`src/actions/if-otherwise.ts` and the new
`test/browser-conditional-zero.mjs` are source changes.

## Actual comparison

One qualification ran on 2026-12-04 from 21:50:19 to 21:50:32 UTC. TypeScript,
production build and shared-presentation export each exited zero. The baseline
browser exited one for three causal assertions, while the candidate exited zero.
Both used the same six fixture identities, browser and test bytes.

| Case | Actions | Operand rows | Baseline | Candidate |
| --- | ---: | ---: | --- | --- |
| Historical compiler document | 89 | 11 | Failed: eight zeros absent | Passed |
| Legacy numeric zero | 5 | 1 | Failed: zero absent | Passed |
| Compound numeric zero | 5 | 2 | Failed: zero absent | Passed |
| Positive number | 5 | 1 | Passed | Passed |
| Numeric string `"0"` | 5 | 1 | Passed | Passed |
| Missing number | 5 | 1 | Passed | Passed |

This is six cases and six observations per lane, covering 114 actions and 17
operand rows. Ten numeric-zero rows were restored. The other 104 complete card
bodies were byte-identical between lanes. Raw source documents, action order,
UUIDs, counts and Nothing actions were preserved. The real renderer was created
once per lane; later observations used its original public `load` lifecycle.

All 252 baseline files, 253 candidate files and 44 bound inputs stayed exact
before and after execution. The generated presentation export matched its
original bytes. There were no skipped cases, page errors or cleanup errors.

The browser used the Vite source renderer. Production `dist` built successfully
as a separate check; that output was not browser-executed. Six selected-card PNGs
were retained, with the positive-number control pair byte-identical. Those images
do not show every card in the 89-action document.

## Historical input and evidence boundaries

The full 89-action input is a historical, compiler-produced unsigned diagnostic
document from source `71225b71f5353a0f661722d154a8b670b52e76f6`. It contains 12
initial If cards; 11 selected numeric rows include eight zeros. Its original
native comparison failures remain unresolved. This web presentation result does
not convert that document into native acceptance, and no new Cherri compiler or
native job ran here.

The original six-observation discovery is preserved separately. It used the same
six identities and is not six additional cases. Before discovery, a read helper
assumed every action had a parameters object and raised `KeyError`; the original
failure is retained, and only that reader was corrected before the probe.

The public regression requires `PREVIEW_CONDITIONAL_FIXTURES` to identify the
retained original fixture file and checks its SHA-256
`c648ad7adb88c43586b947894d679cb3071acc79a2449bc857f8c80d95463390`.
Raw diagnostic input, fixture JSON, streams, screenshots, recipes and full review
records remain private. The test does not generate a replacement historical
fixture or silently substitute a smaller document.

## Independent review and publication

The independent source/driver review passed 42 checks across 538 file bindings.
The independent original-output review passed 48 checks across 562 files. It read
the ten command streams and two outer streams, rederived all case outcomes,
114-action preservation and the 104 unchanged card bodies, checked all six PNG
hashes and viewed five images. Neither reviewer replayed runtime.

The owner read back the canonical 253-leaf Git tree, both changed server file
bodies, parent and branch ref. Separately, the owner verified 112 private
originals plus an inventory in a 113-member archive and received provider success
for that exact archive. The earlier save-pending seal remains unchanged.
Canonical publication and archival custody are owner verification, separate from
the independent output review. Exact record and source hashes are in
`qualification.json`.

The affected file in current public `df1f3a34df7f136f8cc3e536f2b50e9aef5307e0`
was read and still matched the original baseline. The primary owner's accepted
193-case integration run was not replayed and does not include acceptance of
this isolated child. Adoption remains a separate integration step. There is no
new native app, simulator, VoiceOver, performance or broader suite claim.
