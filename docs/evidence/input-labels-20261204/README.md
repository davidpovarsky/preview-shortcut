# Preserve input summary labels and exact Any coverage

The Preview input card now uses the existing content-class and workflow-destination tables only for keys those tables actually own. Unknown authored strings remain literal text in their original order. Names such as `constructor`, `toString` and `__proto__` therefore remain names instead of becoming JavaScript function or prototype text.

`Any` now requires exactly twenty unique entries that together equal the complete original twenty-class table. Order does not matter. Twenty repetitions, an unknown replacement, or an additional entry cannot satisfy that condition. The renderer preserves duplicates in the displayed list; it does not rewrite the input data.

Implementation commit: `f75255e6ffedc8069d88b467e9efa44bae99dbc9`, on base `5a553f413686619e0a6bc4a53c65679839e05a4c`. Only `renderInputs` in `src/render.ts` and one new focused browser test changed. Both original tables and every other renderer function remain byte-exact.

## Actual qualification

The original renderer was first observed on eight synthetic inputs. It incorrectly displayed `Any` for twenty duplicate classes and for nineteen known classes plus an unknown class. Unknown class and destination names became `No` and `Nowhere`; inherited property names became function/prototype text. The original observations remain unchanged.

The subsequent browser qualification ran the same eight case identities on the original source and the candidate. The original retained four causal failures and four passing controls. The candidate passed all eight, with fifteen observations per lane and no skipped case. Thirty observations and the two source lanes do not increase the distinct test count beyond eight.

| Case | Original | Candidate |
| --- | --- | --- |
| Known subset and reversed authored order | PASS | PASS |
| All twenty known classes, in either order | PASS | PASS |
| Twenty duplicates; all twenty plus a duplicate | FAIL | PASS |
| Unknown replacement; all twenty plus an unknown | FAIL | PASS |
| Authored unknown labels, including mixed known/unknown lists | FAIL | PASS |
| Inherited property names | FAIL | PASS |
| Empty and omitted lists | PASS | PASS |
| Input disabled, with known or unknown entries | PASS | PASS |

Every candidate observation preserves the complete source JSON, preview data, authored order, original catalog, UUIDs, all three actual actions, the real count of three, and the Nothing card. The same source and action-body preservation checks also pass in the original lane. The known controls retain their exact input HTML and geometry, and the complete-set control screenshots are byte-identical. The saved unknown-label image visibly contains the authored Hebrew, combining accent, emoji and literal HTML-looking text.

TypeScript checking, the production build and shared-presentation export each exited zero in continuation 02. The generated presentation files remain byte-identical to the originals. Browser acceptance used the actual Vite source runtime in Chromium; the built production bundle was not the exercised browser runtime. The older ten-case Connection test file remains byte-exact and was not replayed.

## Original failure and review boundaries

Attempt 01 stopped at TypeScript with `TS7034` and `TS7005` because the new input-label array needed an explicit type. No production build, export or browser case ran in that attempt. Its failure receipt, source preimage and compiler output remain preserved. The only production repair was `let inputs: unknown[] = [];`; no assertion was weakened.

Before browser execution, independent review corrected the new test's assumption about reload identity: the original host remains, while the inner container and old cards are replaced. Review also removed a redundant outer timeout that could interrupt the unchanged driver's command cleanup and final receipt. A later preparation check moved the new standalone test's default output to a unique temporary directory, because an unignored output directory inside the source would violate its own source-preservation guard. The actual qualification supplies an external output path. All eight case identities and assertions remained intact through these corrections.

Qualification receipt SHA-256: `453c4bd15dbbf1065afb6b94360a72e7c656a6ca11bda9885afeffc8496c05f0`.

Independent original-output review SHA-256: `bdc147eb238b2a4718b9cbe39e73c2e10b6005fe6cb50231f69510dae17d7dfe`. That reviewer read the original streams, both complete source maps, all thirty observations and the saved images without replaying tests. The initial source review is not represented as a successful typecheck; its missed inference issue and the subsequent correction reviews remain explicit.

The original 237-file baseline, 238-file candidate and 29 bound inputs remained exact before and after qualification. The owner separately verified all 238 canonical Git leaves, both changed bodies, the parent and branch ref. Original receipt commit and dirty-source fields were retained; this later publication binding does not restamp the execution.

Raw receipts, logs, images, ownership records, preimages and complete reviews remain in private custody. The owner verified 87 originals plus an inventory in an 88-member archive, and the storage provider confirmed its save. This public addition contains only authored source and the two written summaries; it contains no raw artifacts or private provider identifiers.

## Limits

The `Any` rule concerns the existing Preview table, not a claim that it enumerates every Apple content type. This qualification covers string-valued input-class and destination lists, including unknown strings; it is not a general validator for arbitrary malformed non-string containers. The synthetic identifiers do not assert new Apple wire formats.

There is no compiler, catalog, action-semantic, source-editing, native SwiftUI, main-loader, layout or Nothing-output change. These results grant no Apple Shortcuts runtime, Safari, full RTL/accessibility, deployment, TestFlight or combined-branch integration acceptance. The original baseline failures remain failures.
