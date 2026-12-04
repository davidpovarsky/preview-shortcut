# No-input behavior without parameter fields

**Status: bounded browser qualification passed.** A no-input behavior containing its `Name` but no `Parameters` now reaches the existing rendering switch. The original preview incorrectly displayed `Continue` for the clipboard, ask-for-input and stop-and-respond forms. This change removes only that extra guard requirement.

## Source scope

Implementation `9d16f1d92415bba05d5d2799284ee349ba07068d`, tree `be06e60dc31d46c86307ede2db55373a18f39b47`, is an isolated child of `b25f4895da3f3c7e4d239c28d0b693f5d3614892` on `supplementary/preview-no-input-behavior-67096aab`.

Only `renderShortcutOutputSurfaceBehavior` in `src/render.ts` changes: the guard checks that the behavior exists instead of requiring `behavior.Parameters`. The existing behavior switch, optional response handling, shared input helper, metadata route, input/content-type tables, action headers, catalog, source data and action counting remain unchanged. The second source file is the new isolated regression `test/browser-no-input-behavior.mjs`.

Authenticated public compiler source at `eea0dc214206204fd8efaa25e9a5641b4c4b0043` establishes that Name-only forms are real encodings: the original parser emits the clipboard form, the backend supports the three Name-only forms, and the existing metadata test expects the clipboard Name. This is a source binding, not a compiler execution or a current compiler acceptance claim.

## Actual qualification

One qualification sequence completed on 2026-12-04, 19:31 UTC. TypeScript checking, production build and the original shared-presentation export each exited zero. The same seven browser case identities and eight observations were then executed against the original source and candidate:

| Case identity | Original | Candidate | Expected behavior |
| --- | --- | --- | --- |
| `clipboard-name-only` | FAIL | PASS | Get Clipboard |
| `ask-name-only` | FAIL | PASS | Ask For |
| `error-name-only` | FAIL | PASS | Stop and Respond |
| `clipboard-empty-parameters-control` | PASS | PASS | Get Clipboard with an explicit empty parameter object |
| `ask-known-text-control` | PASS | PASS | Ask For, Text |
| `absent-behavior-control` | PASS | PASS | Continue |
| `error-response-control` | PASS | PASS | Two observations: literal nonempty response and an empty response |

The five command exit codes were `0, 0, 0, 1, 0`: the original browser lane failed the three causal cases; the candidate passed all seven. The four controls passed on both sides. The first six documents remain exactly the six original successful-probe fixtures; the seventh case adds the two existing response-branch controls. There were no page or cleanup errors.

Every candidate case preserves the original document JSON, three actual action cards, three UUIDs, action count, final Nothing action, metadata, content-type data and card bodies. The comparison also preserves all card bodies between the two lanes. Public `load` is used after one real constructor: the host remains, while the inner preview and old cards are replaced and detached as the existing API requires. No fetch, renderer or browser mocks are used.

The four control cases retain identical input/behavior HTML and geometry. The explicit-empty-parameters clipboard control screenshot is byte-identical between lanes. The two Name-only clipboard screenshots show the actual change from Continue to Get Clipboard. Other cases have recorded DOM assertions; the screenshots do not establish visibility of every state. The existing literal response is preserved, including markup delimiters and Unicode, and an empty response creates no response node.

## Original failures and evidence boundaries

The first original-only probe failed after one observation because its authored setup used `meta: false`. The original public route invokes the input renderer only when metadata is enabled. That receipt and its streams remain FAIL; they are not evidence of the product defect or six completed observations. A separately authorized probe changed only that setup flag and output/pin paths. It completed six observations, proving three Name-only losses and three controls before implementation.

The qualification used Chromium 158.0.8127.0 with the actual Vite-served source renderer. Production output was built separately; the generated distribution was not browser-executed. The original 246-file baseline, 247-file candidate and 41 bound inputs remained exact before and after execution. The receipts retain their original parent-commit and dirty-overlay fields. Canonical publication is bound separately and does not restamp those execution records.

Independent source peer `c685a819528a7be591ca7ca8ead759da1ac3d280459792c7b5d4c797ebebaa60` closed with 587 checks and 519 full reads. Independent original-output peer `8604317fad27b9d1a8f77642dc5df91ae7238c5f388c760555ef1ba445bd6bbf` closed with 265 checks and 540 file reads, including dependency/browser bytes, all ten command streams and four PNGs. It did not rerun the product. Both peers reported no findings.

The owner separately verified all 247 canonical leaf identities and modes, both changed bodies, parent and branch ref, then imported the exact canonical commit with a guarded update of the isolated branch. That verification is distinct from the independent peers.

The 88 private records plus inventory were sealed in an 89-member archive, SHA256 `f51f53c58edf063c0e35065e5f60eb6ef009c1cccb9592ae6f08cec25b3ccc0c`, 1,467,633 bytes, and saved successfully. The original pre-save record remains unchanged; the later provider receipt records success separately. Raw logs, screenshots, provider/owner records, failed preparation, review helpers and cleanup-custody records remain private. Git-backed source trees and shared binaries are not duplicated in that archive. Archive verification and saving are owner verification.

This component does not qualify the current integrated preview profile, native application, compiler, CI, release or deployment. Older browser suites were not replayed. Integration remains a separate owner action; this delivery creates no new acceptance gate.
