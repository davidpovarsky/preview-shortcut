# Complete action titles and parameter labels at narrow widths

The actual website showed action titles and parameter labels clipped inside their cards. The shared renderer creates Framework7 `item-title` wrappers for both. Framework7's inherited nowrap rule kept their text on a single line even when the full document did not overflow.

The runtime change adds one scoped rule to `.sp-container .card[data-action-index] .item-title`: allow normal wrapping and break a long unspaced label when necessary. It preserves every original stylesheet byte and changes no JavaScript, catalog, stored workflow values or compiler source.

## Exact source and package

- Base: `8263c8a1c8fefda431218a6ed88050d85849af79` (accepted Header39 delivery).
- Tested implementation: `a5c9adf83eab7cee05166ac80f4a9108a5a76241`.
- Runtime source: only `src/style.css`, six added lines / 182 bytes.
- Package: `preview-shortcut-1.3.4.tgz`, 2,395,877 bytes, SHA-256 `83092970543251251e1d425b380bc48747934792b29b125e74124cd91e787be9`.
- All 102 package members were checked. The 101 non-CSS members are byte-identical to the accepted Header39 package, including every JavaScript module and declaration.
- The minified stylesheet grows by 93 bytes with no removed original bytes. Its SHA-256 is `4956d69c4841ca160fd0842986e01024026b0b722749e3c64f6c7492ee0f24ec`.
- Task: [1221245448745058](https://app.asana.com/0/0/1221245448745058).

The single admitted package build completed in 20.2928093 seconds under its original 120-second child limit, with peak RSS 825,393,152 bytes under the 1 GiB allocation. It reused existing dependencies and caches. All 422 implementation source pins and dependency pins remained exact. The original process receipt deliberately records `packageAcceptance: false` because it predates the separate artifact/browser acceptance; it has not been rewritten.

## Actual browser evidence

The same corrected driver, SHA-256 `45dd71dfeeebf4b643d01a62ef2a1f222a81751b028515e2dacf8b17d4eb7478`, ran the baseline and candidate with identical fixture/catalog inputs and assertions:

| Case | Baseline02 | Candidate01 |
| --- | --- | --- |
| Original Shortcuts fixture, 320 px LTR | FAIL: Add Shortcut to Home Screen clipped | PASS: full title wraps over two lines |
| Original Shortcuts fixture, 320 px RTL | FAIL: beginning of the same title clipped | PASS: full title wraps over two lines |
| Original Shortcuts fixture, 390 px RTL | PASS: full title already fits | PASS: full title remains readable |

The driver checks all seven complete action titles and all fifteen visible ordinary parameter labels, each text-range rectangle inside its title and card, original raw graph preservation, unchanged fixture/catalog/distribution bytes, document overflow, browser errors and local GET-only requests. Each run records eighteen requests and no page/console errors. The candidate's three cases passed in 4.095899158 seconds, peak RSS 159,977,472 bytes. The original 60-second child / 90-second whole bounds were retained. Both processes reaped their owned children.

All three candidate PNGs were actually viewed. The long title and fixture labels remain readable in the recorded LTR/RTL layouts; Hebrew/English values and raw tokens remain visible.

### Preserved initial measurement failure

Baseline01 honestly failed all three cases at the visible-label inventory. Its old predicate admitted seven labels inside closed native `details` elements because Chromium still returned client rectangles for those descendants. The actual screenshots showed those details were collapsed. Only that visibility predicate was corrected to exclude descendants of `details:not([open])`; expected text arrays, counts, range containment, raw graph, overflow checks and time/resource limits were unchanged. Baseline01, its exact driver and original three PNGs remain in the evidence.

The corrected baseline distinguishes two real component title failures from the 390 px case that already passed. It does not invent a third failure or claim that the fixture's ordinary labels were clipped in this wider component container. The actual website uses a narrower nested container; its label/title adoption remains a separate requirement.

An earlier controller preparation syntax error and an ambiguous MCP commit transport error are preserved. The controller parse error occurred before any dispatch; after the commit transport error, actual HEAD/status were read before the sole successful commit. No producer or commit was blindly repeated.

## Evidence layout and reuse boundary

Every `evidenceFiles` key in `verification.json` is relative to this directory, including this README. Each `originalCopies` entry also names its absolute original path and records byte-exact readback. Runtime/test paths in `sourceFiles` and `originalTestsUnchanged` are relative to the repository root. The complete original package remains at:

`/mnt/development/projects/cherri-continuous-preview-title-label-wrap-11243ca6/evidence/buildpack01/preview-shortcut-1.3.4.tgz`

The proof commit adds the exact executed driver, original receipts and this explanation. It does not alter the tested stylesheet or packed runtime. All 56 test/fixture files already tracked at the accepted Header39 delivery are byte-identical. An earlier preparation receipt described the preceding 55-file cohort; the full immutable base tree contains 56 after the Header driver addition. That receipt is preserved, and the verification lists all 56 exact files.

No earlier accepted component/browser cohort was replayed. This is component package and browser evidence; website adoption/publication, actual Apple UI or AX, action execution, compiler acceptance, native distribution, and full-product completion are not inferred. Root owns independent review and the subsequent website consumer integration.
