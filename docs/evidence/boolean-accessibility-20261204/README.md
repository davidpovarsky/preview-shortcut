# Boolean values in preview accessibility

The original preview draws Boolean values with Framework7 toggle graphics. Its
CSS hides each checkbox and prevents pointer interaction. A real Chromium
inspection found that the graphics consequently exposed neither True nor False
in the accessibility tree. Dictionary keys remained readable, but their values
were missing; List entries appeared empty to accessibility consumers.

The implementation adds `role="img"` and the actual `True` or `False` accessible
name to the existing Boolean display container. This follows the
[WAI-ARIA guidance for a graphic made from multiple elements](https://www.w3.org/TR/wai-aria-1.2/#img).
It retains the original toggle markup, CSS, checked state, and noninteractive
behavior. Native SwiftUI editing controls are outside this change.

## Source and execution

Base: `d95be6a4dbbf9674344e61aa4e1ed1eb86a967cb`.
Implementation: `010ed015201538ef5ec5ef0ce109ce15a33a4e5e`.
Implementation tree: `15d37d32facf38b581191d6c110f9f0849da0b61`.
Only `src/value.ts` and `test/browser-boolean-accessibility.mjs` changed.

One qualification ran on 4 December 2026, 11:10:54.679–11:11:07.152 UTC.
The actual execution retains the base commit plus its dirty source overlay in
the original receipts. The later canonical commit is joined through the exact
source, test, and tree hashes; no original execution identifier was rewritten.

| Exact case | Base | Candidate |
| --- | --- | --- |
| `boolean-accessibility/dictionary-true-false` | FAIL: missing accessible values | PASS |
| `boolean-accessibility/list-true-false` | FAIL: missing accessible values | PASS |
| `boolean-accessibility/nested-values` | FAIL: missing accessible values | PASS |
| `boolean-accessibility/reload-replaces-state` | FAIL: missing accessible values | PASS |
| `boolean-accessibility/nonboolean-values-remain-text` | PASS | PASS |

All four baseline failures reached the actual accessibility assertion. The
candidate exposed the correct values in the full card accessibility tree,
including after expanding the original nested Framework7 controls and after
reloading a document with reversed Boolean values. Text that says True or False,
zero, and empty text retained their original text presentation.

Both phases used the same Chromium 158.0.8127.0 executable and the same five
cases. All 194 baseline and 195 candidate source inputs matched before and
after execution and independent review. All three actions, their indices and
UUIDs, the actual count, Nothing, the source JSON, and the shared catalog remained
unchanged. There were no page errors or skipped cases. The original keyboard
mutation hypothesis was disproved: hidden inputs did not acquire focus or
change state when Space was pressed.

TypeScript and the production build passed. Both generated shared presentation
files remained byte-identical. The baseline and candidate screenshot files also
matched byte-for-byte, with SHA256
`9bcb9f7ac634c168d51c6075f05dd588af0b069f257e61dc00e0c523d5d50437`.

## Evidence and limits

`originals-manifest.json` binds 19 verbatim text originals and independent
reviews. The original qualification receipt is
`7605e8205093889bbcbe813336e62b392327f2bb0f0d2047874f98c603f11784`.
The source and execution peers inspected the files without rerunning tests.
The screenshot originals are retained privately, with their custody hash in
`screenshot-custody.json`; no raster or archive is published here.

This proves the bounded Chromium accessibility-tree behavior of the Vite dev
renderer. It is not a VoiceOver, screen-reader, Apple runtime, or SwiftUI test.
The production build was checked separately. The fixtures use `meta:false` and
`variables:false`; earlier Dictionary, List, and general-renderer suites are not
rerun or added to this five-case count. No compiler, consumer adoption, main
branch, or deployment was changed.

Public source and these synthetic text records were classified before remote
Git object creation. The bounded text classification does not claim the full
simulator QA publication stage or a general privacy guarantee.
