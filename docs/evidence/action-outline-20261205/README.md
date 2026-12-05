# Searchable action and group outline — 2026-12-05 UTC

Implementation: edb5082cb6a422d0823ae9750283be18bcc25ab5.
Exact parent: 8557064232ecdce0b4223eab7b4d64f17662f937.

## Behavior

Shortcut Details now contains an outline of every original action occurrence,
including If/Otherwise, Menu branches, both Repeat forms and end markers.
Names, output labels, identifiers and original one-based action numbers can be
searched. Search preserves the canonical parent/branch/end context and relevant
structural diagnostic rows; it never silently presents a malformed enclosing
group as valid.

The outline uses the existing reference inventory for titles and ancestry and
the existing layoutActions result for roles and accepted start/end pairing.
A group can be collapsed only when it has a proven matching end and no
structural diagnostic anywhere in its range. Invalid and unclosed groups remain
expanded. Collapsing a parent preserves nested collapse choices. Search reveals
matching context temporarily; clearing the query restores the prior choices.
Every source action and DOM occurrence remains intact.

Native buttons navigate to exact original action indices through the existing
reviewed navigation helper. Its body is unchanged; this branch only exports it
for reuse. Duplicate or absent UUIDs do not become positional guesses.
Navigation closes only the owning preview's dialog and focuses its original
card. Arrow Up/Down, Home and End move among visible outline action buttons;
Enter and Space retain native button activation. Escape clears a nonempty
query before the existing dialog Escape behavior applies.

Labels use text nodes and bidi isolation. The layout retains original depth
while bounding visual indentation on narrow displays. Existing named-variable
controls, the shared reference inventory, document reload behavior, metadata
precedence and the meta=false option are preserved.

## Actual qualification

| Execution | Result and boundary |
|---|---|
| Original parent, initial eight cases | Six missing-feature FAIL, one modal-pointer helper FAIL, one legacy control PASS |
| Corrected keyboard-only baseline | One missing-navigator FAIL |
| Initial candidate | Seven PASS; one hidden-dialog helper selector FAIL |
| Corrected reload and new diagnostic-search control | Reload PASS; diagnostic row omission FAIL |
| Diagnostic-context repair | Three related cases PASS: normal search, malformed structure and retained diagnostic row |
| Observed RTL text-direction baseline | One FAIL: English status/help/warning inherited RTL; Hebrew output was correctly RTL |
| Three dir=auto attributes | One PASS: English text LTR and Hebrew output RTL |

These records cover ten distinct cases with passing observations across bounded
executions, including two overlapping controls after the search repair. They
are not a final combined ten-case replay. Original failing runs and helper
mistakes remain preserved and classified separately. Passing observations had
no page errors, retained input documents and original action counts, and kept
all measured input source bytes unchanged within each execution.

The original TypeScript check passed before the initial browser candidate.
The final original npm run build (TypeScript and Vite) and original shared
presentation exporter both passed on the final frozen source. No build
configuration or export loader changed.

The independent root source review accepted canonical pairing, diagnostic
boundaries, original rows/indices, branch/search context, collapse-state
restoration and unchanged navigation. The final text-direction delta consists
of only three dir=auto attributes; its separate review status is recorded in
verification.json. Raw source snapshots, process streams and screenshots are
retained privately; verification.json is an authored index of their hashes.

## Reproduction and integration

test/browser-action-outline.mjs exercises the actual Vite renderer in Chromium.
It takes PREVIEW_SOURCE, PREVIEW_EVIDENCE, PLAYWRIGHT_MODULE and
CHROMIUM_EXECUTABLE, using the same runner pattern as the existing bounded
renderer tests. PREVIEW_CASE_FILTER optionally selects comma-separated case
prefixes. No matching selection is an error. The existing primary suite and
its runner are unchanged.

This branch is stacked on the delivered reference-inventory branch. The
original primary integration/193-case gate and supplementary Date operand
scope remain reserved. No Date/renderConditional, catalog, compiler, native
editor, Pure or workflow source changed. These browser results do not certify
Apple/device execution, physical accessibility, registry publication,
TestFlight, or project-wide acceptance. The separately qualified packed
reference-inventory artifact remains bound to its own earlier source; it is
not relabeled as this new outline artifact.
