# Preserve unknown serialized value envelopes

The renderer could interpret an unknown or contradictory `WFSerializationType`
as a known reference or literal text solely because its inner `Value` looked
familiar. This hid the wrapper's original meaning and fields from the preview.

Three guards in `src/value.ts` now require a matching serialization tag before
using those existing rich renderers. Literal text accepts `WFTextTokenString`;
direct and nested-variable references accept `WFTextTokenAttachment`. The
existing untagged forms remain compatible. Other wrappers use the existing raw
value renderer, preserving their complete original JSON as text.

Known variables remain rich native DOM components. The change does not modify
workflow data, synthesize a type or source mapping, alter the action catalog,
hide actions, or change their count. It makes no compiler or native app changes.

## Exact implementation and qualification

- Parent: `327b0478bfd5ec8fde95ac7b0a197a1e4d0785b2`.
- Implementation: `58e4e8d0397edc1c07224260798fabcc73a3086b`.
- Implementation tree: `c3360a7fa5ae820152afa65105e5d3c4cae0ea5d`.
- Only product file: `src/value.ts`.
- New authored test: `test/browser-opaque-envelopes.mjs`.

The original qualification ran on 4 December 2026, 13:51:07–13:51:23 UTC,
against the exact parent with these two source changes. The later implementation
publication was independently read back: all 228 Git leaf entries and both
complete source files match the qualified bytes. This summary is a subsequent
metadata-only child; it does not imply another execution.

| Distinct case | Original parent | Qualified implementation |
|---|---|---|
| Unknown reference wrapper | FAIL | PASS |
| Known but contradictory reference wrapper | FAIL | PASS |
| Unknown literal-text wrapper | FAIL | PASS |
| Known but contradictory literal-text wrapper | FAIL | PASS |
| Unknown nested-variable wrapper | FAIL | PASS |
| Reload from known reference to opaque envelope | FAIL | PASS |
| Known-envelope and untagged compatibility control | PASS | PASS |
| Mixed-token and opaque-payload control | PASS | PASS |

These are eight fixed test identities. The original parent had six causal
assertion failures and two passing controls; the candidate passed the same
eight identities. Every case reached the original renderer. There were no
page errors or timeouts. TypeScript, the production build and the shared
presentation export each exited successfully. The exported presentation files
were byte-identical to the existing shared assets.

Each actual snapshot retains all three actions, the correct count, the
`Nothing` card, original UUIDs, full source data, catalog and text-only HTML
handling. The reload case verifies that the previous known-reference DOM node
is detached and replaced by the complete new envelope. Full input maps of
227 baseline and 228 candidate files were unchanged before and after execution.
The known-envelope control screenshot was byte-identical across both lanes.

## Evidence and review

The qualification receipt is
`f7dd692e0f9dc70f351d10a1cfe5d39b1f8688b79affebcd79bc37b84c295101`.
An independent reviewer checked the source and driver before execution, then
read the original receipts, all ten command streams, complete input maps, every
retained DOM snapshot, both presentation exports and four screenshot hashes.
The reviewer read 476 unique files and viewed three distinct images without
importing or replaying the candidate. The source and execution peer hashes are
recorded in `qualification.json`.

Original evidence is retained separately in a private, byte-verified archive:
41 original members plus one inventory, 546,106 bytes,
SHA-256 `81990bad542ab23b8efddf75bda63261495ca7350d25ed5d7ba0e3c2378bcf4a`.
The original command streams, screenshots, host observations and private peer
records are not included in this public summary.

## Limits

The actual runtime was the original Vite-served source renderer with Chromium
158.0.8127.0. The production bundle was built separately and was not executed.
Safari, screen readers, native Apple execution, iPhone/iPad acceptance, combined
branch integration and deployment remain outside this component qualification.
Previously accepted browser suites were not replayed or counted as new results.

The opaque-value screenshot is clipped by the existing preview scroll area
after the beginning of the third row. Complete preservation of all rows is
established by the actual DOM and data assertions, not by a claim that every
row was simultaneously visible or that scrolling was tested. The unchanged
control screenshot shows the known rich references, literal HTML text and
`Nothing` normally.
