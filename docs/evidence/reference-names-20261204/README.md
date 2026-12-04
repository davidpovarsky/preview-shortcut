# Preserve authored rich-reference names

Preview Shortcut now retains authored `Variable` and `ActionOutput` names even when they are spelled `Ask`, `CurrentDate`, `DeviceDetails`, or `ShortcutInput`. System labels are selected from the original reference `Type`, so a real `Ask` reference receives the existing “Ask Each Time” label consistently in direct and token forms. The original producer UUID links, glyphs, prompts, aggrandizements, strict reference codec, raw fallbacks, and every action remain intact.

The production change is confined to `renderInlineRef` in `src/value.ts`: remove the name-based global-label switch and handle `Ask` in the existing type switch. A separate browser test exercises eight focused cases. The catalog, generated presentation metadata, list/dictionary code, and native application are unchanged.

## Source and execution binding

- Implementation: `bc5e38396024e2d32cbe10e6a398106613a01c11`.
- Tree: `8ce000dcfca83727b470de2d4a7ae3e2b64b986e`.
- Base: `a38fa898c4b122e312d321d8d8d573c9fe84b00b`.
- Production SHA-256: `98953ba332f3fc76e7ba93e7c8dba68a9694fa5652c2731a8a921df5fb4105d6`.
- Test SHA-256: `f64ccaeb78e48456b3ad66434de151616f5361292561517e2c621a13c5b043c3`.
- Original qualification receipt: `57d9c40a7f2a38e8dacb38080ffd5da9950786dc8acd188edc5540392f7fb477`.

One qualification ran on 2026-12-04 from 12:09:38.249763 to 12:09:51.049881 UTC. TypeScript, the production build, and the original shared-presentation export passed. Chromium 158.0.8127.0 executed the same eight fixtures and test identities against the unchanged base and the candidate. The base retains five causal failures and three passing controls; the candidate passed all eight, with no skips or page errors.

| Exact test identity | Original base | Candidate |
| --- | --- | --- |
| `reference-names/named-variables-keep-global-spellings` | FAIL | PASS |
| `reference-names/action-outputs-keep-authored-names` | FAIL | PASS |
| `reference-names/mixed-token-names-preserve-utf16` | FAIL | PASS |
| `reference-names/variable-inventory-keeps-authored-names` | FAIL | PASS |
| `reference-names/ask-label-uses-proven-type` | FAIL | PASS |
| `reference-names/system-global-type-controls` | PASS | PASS |
| `reference-names/authored-unicode-and-modifiers-control` | PASS | PASS |
| `reference-names/opaque-attachments-remain-raw` | PASS | PASS |

Every candidate case preserves the original JSON, generated catalog, real action count, order, UUID IDs, and Nothing action. The comparison also requires identical producer hrefs, glyphs, raw values and diagnostics. Hebrew, emoji, NFD text, literal HTML-like names, prompts, dictionary-key modifiers and coercions retain their authored text. The original malformed UTF-16 attachment and opaque fields remain raw JSON.

The complete 221-file baseline and 222-file candidate input maps match before and after execution. The original receipt still records its actual base commit and dirty candidate overlay. Publication does not rewrite those observations. Owner readback separately verified the canonical commit, parent, branch, all 222 blob entries, and both changed file contents.

## Review and evidence

The independent source review (`f4e20e0af6a8ed10f1b86e2ac3532c20daf323ef276fa609cf48bf0fbf3a5242`) preceded execution. The independent original-evidence review (`5f3dd3cf65b478021d58a478a319f52a7b3eda67f7a03ae5d10cfecbef545a81`) checked all ten command streams, source maps, eight fixture identities, two exported metadata files, three receipts, and four screenshot hashes without rerunning tests. Three unique saved images were inspected. The Unicode/modifiers control PNG is byte-identical across the two runs (`a79c62970a6aa89ccf66120e31f4f74d6b38b7519829fbe692bc0ff27d971d6b`).

The private evidence package retains 44 originals plus its inventory. Its archive SHA-256 is `8ad1558a29d879369c56c3cc21d7ac05b629b3931be634bedfed630c82302648`; the inventory SHA-256 is `63a579cd336c21b8b571444f622050838c77951271077b46c73b5e0add5ff3f4`. The owner verified the complete membership and every hash locally and again in private remote custody at 12:23:24.843723 UTC; custody receipt SHA-256: `42ada5a869c42aa27845c556d4e39d7a0e83065f8884d78aa6f2caa437caeea2`. This custody verification is separate from the independent execution review. Raw logs, screenshots, context, reviews and the archive remain private; this directory contains only authored summaries.

## Qualification boundaries

Browser acceptance used the actual Vite dev source renderer. The production build passed separately; its `dist` output was not browser-executed. The inventory case checks names in the DOM while the panel remains hidden; opening and keyboard behavior belong to a separate owner scope. Saved output screenshots show the first renamed chip and clip later rows, so they do not establish visibility or interaction for every chip. The four collisions are asserted in the actual DOM.

The six earlier intake observations are not counted as additional accepted tests. Fixture encodings are tied to original Cherri source at `06bc39dd245e7fafb4f641d6eb8035bec01b23cb`; this work did not run the compiler or establish native Apple runtime acceptance. No deployment, merge to main, native build, or primary integration gate is claimed. Full hashes and per-case results are in [summary.json](summary.json).
