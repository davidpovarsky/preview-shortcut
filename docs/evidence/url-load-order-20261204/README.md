# Keep the latest document during URL loading

A pending URL response could replace a newer requested shortcut or a document
opened directly. The preview would display the old data and action cards while
its URL still named the latest request.

The original `ShortcutPreview` now keeps a revision per instance. Starting a URL
request or calling `load()` supersedes earlier responses. Both response headers
and the completed body are checked before they can change the document. Stale
HTTP failures do not report errors against the current document; current HTTP
and parser errors still reach the original logger. The original parser, public
method return values, and logger runtime remain in place. Logger argument types
now accept the actual unknown catch value without changing its error object.

## Actual verification

Implementation: `c49b06aa52fbfa4145448f85cfcfc97818f03be6`, on
`faf46b12b87ac9862da0435dbc1f5d1e488435ce`. Both source bodies, the parent/ref and
all 219 blob entries in the tree matched. Execution occurred on that base with the two
source changes present; the original results are not relabeled as a later commit.

On 4 December 2026, 11:46:50–11:47:05 UTC, the same seven browser cases produced
four baseline failures and three passing controls, then seven candidate passes.
TypeScript, production build and shared-presentation export also passed. Shared
metadata remained byte-identical. All 218 baseline and 219 candidate source
inputs were preserved before/after and checked independently without a rerun.

| Case | Baseline | Candidate |
| --- | --- | --- |
| Latest URL response remains current | FAIL | PASS |
| Direct load supersedes pending URL | FAIL | PASS |
| Body finishing after new load is ignored | FAIL | PASS |
| Stale HTTP error is not attributed to current document | FAIL | PASS |
| Current HTTP error is still reported | PASS | PASS |
| Current parser error is still reported | PASS | PASS |
| Two previews retain independent loading revisions | PASS | PASS |

The test uses real HTTP and the existing browser fetch/parser/renderer. It checks
all document data, action counts/order, Nothing cards, UUIDs, diagnostics and the
catalog. Two previews share the real Framework7 object through the constructor's
existing `framework7` option. Neither public loading method is replaced.

## Retained attempts and boundaries

Attempt01 stopped at a TypeScript error before any browser case. Attempt02 passed
six candidate cases, while the two-instance control failed on both sides because
it incorrectly constructed Framework7 twice. The test setup was corrected through
the existing injection API; no case or assertion was removed. Both failures and
their exact sources remain preserved alongside the final originals.

The independent review matched all ten final output streams, source maps, seven
case identities, 20 HTTP events and ten requests per side, and 20 document
snapshots across both sides. See `qualification.json` for the original hashes,
review identities and bounded private-custody receipt. The public package contains
only authored source and summaries; raw logs and archives remain private.

This qualifies the Vite development-source renderer in Chromium158. Production
output was built separately and was not run in a browser. It does not qualify
SwiftUI, compiler behavior, Apple runtime, all earlier tests, integration, site
deployment or TestFlight. Existing renderer/value/catalog/compiler modules were
not changed by this component.
