# Preview Shortcut: independent Details tabs

Implementation `592f33fa50b89840a279af38c808d0c79e1e2f2b` on `supplementary/preview-details-tabs-67096aab`, based on the frozen Details delivery `255e7025a1bdd9619a1f5b627ec0cc91b5b04932`.

## What changed

With two previews on one page, choosing Setup or Details in one dialog also changed the other preview's tab content. Its segmented highlight could disagree with the content. An ordinary-click intake on the clean original source reproduced this without mutating either shortcut.

Each dialog now chooses a pair of unused tab IDs and passes those exact targets to the existing segmented links. The original `tab-details` and `tab-setup` IDs remain when available, including the single-preview path. Existing IDs in the host page are preserved. The original Framework7 8.3.4 routing, tab events, links, classes and keyboard behavior still perform the transition; no replacement tab controller was added.

Only `src/render.ts` and a new focused browser test change. Details/Setup content, the modal opening/closing controls, CSS, catalog, action order, raw values, UUID and true action count—including Nothing—remain intact. The source data is not rewritten.

## Actual bounded verification

One qualification ran on 4 December 2026, 13:46:38–13:46:57 UTC. TypeScript, the production build and the shared presentation export exited zero. The generated presentation stayed byte-identical.

| Lane | Same unique browser cases | Pass | Fail | Page errors | Original exit |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original `255e` source | 6 | 1 | 5 | 0 | 1 |
| Candidate | 6 | 6 | 0 | 0 | 0 |

The six exact identities in `summary.json` cover an unopened first preview, alternating dialogs with retained selection, actual Tab/Enter input, document reload, collisions with existing host IDs, and the unchanged metadata-disabled/empty-preview control. The tests check real Framework7 show/hide events and their owning preview, original tab HTML, document JSON, all cards/counts/UUID, opaque data and the catalog. Full source maps stayed exact: 225 original files and 226 candidate files. The initial screenshots were byte-identical.

Before the run, two new-case setups were corrected to close the current viewport-fixed dialog through its real close button before opening another. The earlier unexecuted test, driver, manifest and source peer remain retained; this was not a rewritten execution result. The previous eight-case Details test file remains byte-identical and was not replayed.

The original qualification receipt is `fc92f73bbecaad46a040baab9f06a9b917b55cb955ece87f65c685af9763265d`. Its original baseline failure is preserved. Its source commit/dirty overlay still describe the actual `255e` input at execution; later publication is bound separately.

## Independent review and original custody

The pre-execution source/driver peer `59ab5cd8…` and final modal-setup delta peer `250cc180…` are retained. The independent execution peer `c8458267…` read 473 files, 1,353 source-file hash bindings, 54 retained DOM snapshots, all ten original command streams and four original screenshots without replaying a test.

Initial screenshot bytes match. The two selected-dialog screenshots are also identical; they do not visualize the state of the hidden other preview. That isolation is established by the saved DOM snapshots and original Framework7 show/hide events.

Owner Git readback verified the canonical parent/ref/tree, all 226 source-tree leaves and both complete changed source files. This publication check is separate from the execution peer. The original private packet contains 121 retained files plus an inventory, with every member checked byte-for-byte and its durable save confirmed. The archive SHA256 is `3d8d56b2d81dd13f811e02aa2b4772e2add375ef37fa2c1f7a836965da4977b6`. Complete peer reports and the unexecuted pre-correction history are included; only two authored summaries are published.

## Scope

Browser acceptance used the actual Vite development renderer and Chromium 158. The production distribution built successfully but was not executed in the browser. This is not a rerun of old11, acceptance of a combined integration, Safari, VoiceOver, SwiftUI/iPhone/iPad, compiler behavior, TestFlight or a deployed site.

Only authored summaries belong in this evidence directory. Raw logs, screenshots, source snapshots and complete review artifacts remain in private custody. Canonical Git and archive checks are attributed separately from the independent execution peer.
