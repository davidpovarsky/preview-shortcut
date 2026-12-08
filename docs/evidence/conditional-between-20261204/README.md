# Both operands in numeric Between previews

Numeric Between conditions displayed their lower bound while omitting the upper
`WFAnotherNumber` operand. The renderer now displays both operands for numeric
condition code `1003`, including an upper bound of zero or an existing typed
reference. It uses the original `actionText` and `renderValue` helpers. Missing
upper bounds and single-bound comparisons retain their existing output.

Source implementation: `411048d2674d3e69b92bab32446f25c2a0ef73c2`, isolated parent
`a9da7ced428b42b87394b74c14857362ff908049`. The only source changes are four added
lines in `src/actions/if-otherwise.ts` and the new focused regression
`test/browser-conditional-between.mjs`. The remaining renderer bytes are exact.

## Actual comparison

One qualification ran on 2026-12-04 from 23:11:36 to 23:11:49 UTC. TypeScript,
production build and shared-presentation export each exited zero. The baseline
browser exited one for four causal assertions; the candidate exited zero. Both
lanes used the same six fixture identities, test bytes and Chromium executable.

| Case | Expected operand row | Baseline | Candidate |
| --- | --- | --- | --- |
| Legacy Between | 10 and 20 | Upper bound absent | Passed |
| Compound Between | 3 and 9; separate greater-than 5 row | Upper bound absent | Passed |
| Zero upper bound | -5 and 0 | Upper bound absent | Passed |
| Typed reference upper bound | 2 and authored upper-reference label | Upper bound absent | Passed |
| Single-bound zero control | Greater than 0 | Passed | Passed |
| Missing upper-bound control | Between with lower bound 4 only | Passed | Passed |

There are six cases and six observations per lane: 30 actions and seven operand
rows. Four upper-operand rows were restored. Three unaffected rows and 26 complete
unaffected card bodies were byte-identical between lanes. Documents, action order,
UUIDs, counts and Nothing actions remained exact. The actual preview constructor
ran once per lane; subsequent cases used its original public `load` lifecycle.
The host remained connected while each load replaced its inner root and detached
the old root and cards.

All 255 baseline files, 256 candidate files and 51 bound inputs stayed exact
before and after execution. The generated presentation export matched its
original bytes. There were no skipped cases, page errors or cleanup errors.

The browser exercised the Vite source renderer. Production `dist` built in a
separate command and was not browser-executed. Six selected-card PNGs were
retained; the single-bound control pair was byte-identical. Those images cover
the legacy, compound and control cards. Other outcomes are established by the
retained DOM, including the upper reference's authored label and href; no click
or navigation acceptance is claimed. The existing lower-input presentation is
unchanged.

## Inputs and earlier attempts

The six documents are hand-authored synthetic fixtures derived from the original
compiler encoding contract for numeric `1003`, `WFNumberValue` and
`WFAnotherNumber`. They are not outputs of a compiler execution or native
captures. Their exact JSON is embedded in the public regression. An optional
external fixture must match the same SHA-256:
`441b7f4bfaa243659f615182c5da8e5a066008e431c16186674930911ce18857`.

Both earlier discovery attempts remain preserved with zero observations. The
first used an authored source-root path that did not yet exist and failed at its
Git invocation before browser launch. Its original failure status is unchanged;
it is not evidence of product source mutation. After that path was corrected,
the second attempt was held before dispatch because free space was below the
unchanged resource floor. The qualification above is the first completed
baseline/candidate comparison. These preparation attempts add no cases or
coverage.

## Independent review and publication

The independent source/driver review passed 67 checks across 549 file bindings.
The independent original-output review passed 57 checks across 576 bindings. It
read the ten command streams and two outer streams, rederived all six outcomes,
the seven operand rows and preservation of the 30 actions and 26 unaffected card
bodies, authenticated all six PNGs and viewed five images. Neither reviewer
replayed runtime.

The owner read back the canonical 256-leaf Git tree, both changed server file
bodies, parent and branch ref. Separately, the owner verified 116
private originals plus an inventory in a 117-member archive and
received provider success for that exact archive. The earlier save-pending seal
remains unchanged. Canonical publication and archival custody are owner
verification, separate from the independent output review. Exact source and
record hashes are in `qualification.json`.

The recorded baseline commit and candidate dirty-overlay fields in the original
receipts remain unchanged after publication. The primary owner's accepted
193-case integration suite was not replayed, and this isolated child is not
claimed as adopted. No new Cherri compiler, native app, simulator, VoiceOver,
performance or broader-suite result is claimed. Raw streams, screenshots,
recipes, ownership records and full peer artifacts remain private.
