# Variable-flow component evidence — 2026-12-06

Source commit: **2942b22e8f4b0c5bc36eddf20396fc3267871bd5**

Base: **19de4b4c8af8e9a337f42ca05a096f5178c9c930**

Branch: **next/preview-variable-flow-4343abda**

Asana: **1221196791552961**

Conversation: **conv-4343abda95674a4aa2f067e7634dc8af**

Actual agent: **agent-b677d952fe974b5cb14c8fc5bee2dfc7**

## Delivered behavior

The Variables panel now relates every admitted, recognized named-variable use to its possible last Set/Add write actions across canonical If/Otherwise, Menu, Repeat and Repeat Each groups. It preserves exact names, original action indices and stored reference paths, and provides native keyboard controls for source navigation.

The analysis is conservative. It reports possible unassigned paths, loop-carried paths and unknown dynamic write targets. Malformed/unsupported groups and resource limits refuse a complete answer rather than presenting a partial candidate set. Existing reference parsing, action layout, Date rendering, input APIs, lifecycle, data identity and card indices are unchanged.

See [the feature contract](../../variable-flow.md) for the model, bounds and usability behavior.

## Actual qualification

| Retained execution | Actual result |
| --- | --- |
| Original baseline, one selected scenario | 1 FAIL: six original cards and the existing named-variable inventory were present, but the new per-use flow panel was absent. No page errors; all inputs unchanged. |
| Original npm build on frozen production | PASS: original TypeScript and Vite build completed. |
| First focused browser execution | 12 PASS, 1 FAIL, no page errors; all 11 source/test inputs unchanged. |
| Focused continuation | 2 PASS, no page errors; all 11 inputs unchanged. It covers the retained RTL scenario through actual keyboard controls and a new fail-closed bounds case. |
| Actual packed-package browser consumer | 4 PASS, no page errors; all six declared/exported target hashes unchanged. |

The source/browser total is **14 distinct accepted case identities across two executions**, not a single run of 14 passing cases. The packaged consumer has four separate case identities. No primary historical suite, Apple runtime, signing or device test was replayed.

The original first-run failure is preserved. With two nested Variables overlays simultaneously open, a pointer click on the inner summary was intercepted by the outer overlay. The continuation uses the actual native summary focus plus Enter and preserves the navigation assertions. It proves the keyboard path and correct preview scoping; it does **not** repair or qualify the original pointer-overlay behavior.

## Packaging correction and original artifacts

The original command was npm pack --ignore-scripts --json. The installed npm nevertheless ran the original prepare/build script, which passed and produced the tarball. Its mixed build-plus-JSON stdout caused the first packaging controller to fail while decoding JSON, before any packed-consumer case.

Both actual build executions are retained. Recovery decoded the single complete trailing JSON array from the unchanged original stdout and used the existing tarball. It did not repeat packing or building. The package manifest, entry, CSS and declarations match the extracted actual package and the corresponding built files. No generated artifact was patched.

The packed consumer imports the actual package.json export target and its declared CSS from the extracted npm package. It verifies branch alternatives and read-before-write order, scoped keyboard navigation and expansion, Repeat Each with Hebrew/narrow CSS, and malformed-group refusal with shipped type declarations.

The original tarball, raw process streams, original controller failure, exact controllers, historical test-driver versions, final consumer driver, read-only peer receipts and source commit readback are retained under this directory. The manifest binds every listed evidence file and all six authored source files. Source and evidence publication use ordinary isolated commits; this component does not publish npm or promote the main branch.

## Acceptance boundary

The model does not execute predicates, counts, cancellation, early exits or external effects. Ordinary actions fall through, so reported paths are conservative static possibilities. A last Add action is not full value provenance and does not imply that earlier contents were replaced. Exact runtime values, types and definite assignment remain unknown.

Canonical group and reference helpers, Date conditional rendering, native editor/AX work, the original primary integration suite and product release remain separate obligations. The independent review is read-only and binds the original evidence; it adds no reviewer test execution or runtime credit.
