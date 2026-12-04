# Import questions for unknown or unsupported actions

This source component prevents a single import question from aborting a Preview Shortcut document. The original Setup renderer assumed every referenced action had a built-in definition. An unknown action therefore threw before the header or any action cards were displayed, even when the existing metadata API supplied its presentation. Questions with unresolved action indices silently disappeared.

Implementation **d062bdad338ddcaa600226379f902a6589ff80ba**, tree **f146af7bb55abb16dee9267a63b95dc3a8bcc583**, is isolated above **1af6ea525e9cab991a9ffec8f93980cab6ff3267** on `supplementary/preview-setup-questions-67096aab`.

## Change

Only `renderSetupTab` inside `src/render.ts` changes production behavior. It uses the existing built-in definition, external metadata and generic fallback precedence. A question targeting an unknown action keeps its original text/default value and uses a proven metadata title or its actual identifier. Titles are inserted as text.

Unresolved targets, malformed rows or collections, and rows with unrecognized fields retain their complete original JSON with a bounded explanation. Array positions are preserved directly; they are not invented action identities or compiler source mappings. An exception from the existing rich-value preview is isolated to its own row, leaving the other questions and all action cards available.

No catalog is duplicated. The existing value codec, Framework7 tabs, action renderer, CSS and compiler/native sources remain unchanged. The two original test files containing eight Details and six Tabs cases remain byte-exact and were not replayed.

## Actual focused qualification

One formal run executed **2026-12-04 14:22:14.821–14:22:33.599 UTC** using the actual original renderer and Framework7 in Chromium 158. The same nine distinct cases ran on both sources: **seven original failures plus two control passes; nine candidate passes**, with no page errors. These are nine identities, not eighteen independent tests.

The cases cover a known-action control; an unknown action; existing external metadata; unresolved or invalid action indices; malformed rows and extra fields; a malformed question collection; an existing rich-renderer exception; reload; and empty, absent and metadata-disabled controls. Every candidate case preserves original or explicitly reloaded source JSON, UUIDs, actual card order/count, Nothing, the catalog and supplied metadata.

The rich exception case reaches the original ActionOutput renderer before its action context is initialized. The accepted behavior is complete raw-row preservation with the neighbouring question and all three action cards retained. It is **not** acceptance of rich-reference rendering in Setup.

TypeScript checking, the production build and shared-presentation export each exited zero. Full source-file maps contain 228 baseline and 229 candidate entries and match before/after. The known-question screenshot is byte-identical (`b1128286c185afaf36d643c2e1edc2fe4846c2e6849767d54ff94dfef4fe0f5e`). The known/unknown single-question screenshots show the question and default answer with literal HTML text; preservation of all rows in larger fixtures is proved by DOM observations, not simultaneous screenshot visibility or a scrolling test.

Original formal receipt: `409796675df0e1ddd2219e9f0bfd7d9dd5a2b3e34957b7c36259f26cb8d388cf`. The earlier five-observation intake on source592f is retained separately and earns no qualification credit. Both intake and formal baseline have the same original renderer bytes. Original failures and actual baseline/dirty-overlay source fields have not been restamped with the later publication commit.

## Independent review and custody

The source/driver review (`9145573f…`) closed before execution. The independent original-evidence review (`ec9fc71b…`) read 479 files totaling 12,507,721 bytes, all ten command streams, both full source maps, actual DOM observations and three screenshot files, without replaying tests. Its full hashes and all nine case IDs appear in the companion summary.

The delivery owner separately read back all 229 canonical Git leaves, both complete changed files and the parent/ref/tree (`f07e439c…`). This later publication verification is distinct from the runtime evidence and independent review.

The 649,207-byte private archive (`4670c6ee0d5eb2936ccb3ae80c9b46b17bd4729e38f87eb05b50e078fdb436ef`) contains 86 originals plus an inventory. The delivery owner verified every member byte; a successful provider acknowledgement confirms durable saving. Raw logs, DOM payloads, screenshots, source snapshots and peer reports remain private. This directory contains only two authored, bounded public summaries.

## Scope limits

Browser acceptance used the Vite development renderer. The production distribution was built separately and was not executed in a browser. These results do not establish Safari, screen-reader, SwiftUI/iPhone/iPad, Apple runtime, combined integration, main-branch merge or deployment acceptance. The existing nested value codecs keep their original contract; raw fallback for unproven question structure does not infer missing source mappings or repair shortcut data.
