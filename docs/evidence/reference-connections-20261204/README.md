# Proven action connections in Preview Shortcut

The preview no longer draws a connection merely because an opaque parameter contains a matching output UUID. It first uses the original reference validators to establish a complete attachment or a valid token-string reference. The existing producer matching and action order stay unchanged.

This fixes misleading lines for envelopes with unknown outer or inner fields, dictionary-shaped values containing output fields, malformed token ranges and unknown serialization markers. The original values remain in the workflow and in their existing card display. No action is removed and the displayed count remains the actual count.

## Published source

Implementation: `04229f1852d189adbc86d932fa5eca09eab39ccf`.

Tree: `61dd196822161297cd22ca64b8165eaf90fa47e3`; parent: `4bef07a7d2fc61a9e7ddabc94ad3c03ea7f4265d`.

The change is confined to `renderActionConnection` and imports of the existing `isReferenceAttachment` and `tokenStringSegments` helpers in `src/render.ts`, plus `test/browser-reference-connections.mjs`. The codec, value renderer, action catalog, styles and compiler are unchanged. The owner read back all 235 canonical leaves and both complete changed files, together with the parent and branch reference. This source publication binding is separate from independent runtime-output review.

## Actual qualification

One qualification on 4 December 2026 at 15:43:03–15:43:20 UTC ran the same ten Chromium cases against the original and fixed source. The original produced **five causal false-connection failures and five passing controls**. The candidate passed **all ten**, with zero page errors.

The cases cover direct attachments, variable attachments, the existing marker-free wrapper, unknown outer and inner fields, dictionary-shaped envelopes, invalid token ranges, unknown serialization, a valid Hebrew/emoji UTF-16 token string, and the original conditional-wrapper display. The opaque outer-field case also reloads the existing preview through its public API and verifies that the old cards detach.

Every case retains three actions, including Nothing, the actual count, complete source JSON, UUIDs and the original catalog. All card bodies, raw values and rich-reference displays are identical between the original and fixed lanes; only the connection state changes in the five regressions. The known-direct screenshots are byte-identical. Retained opaque screenshots show the false line disappearing while the complete raw envelope stays visible.

TypeScript, the production build and shared-presentation export all exited successfully. The generated presentation files are byte-identical to the existing shared metadata. All 234 original source inputs, 235 candidate inputs and 33 bound artifacts remained unchanged during execution. The actual receipt is `5d9eb86f98793bed0007e97c9182b7ddc96c530093ac03bb0b4994ecdc2dbce1`.

Independent source/driver review closed before execution. An independent reviewer then read the original streams, full input maps and 33 bindings, all ten identities and 22 saved snapshots, and the retained images without running the code again. The reviewer independently reconstructed the literal and typed values, UUIDs and UTF-16 offset. This review does not claim canonical remote publication or archival custody; those are separate owner checks.

The private original archive contains 62 records plus its inventory, 63 members total. The owner reopened and verified every member against its original byte hash. Its SHA-256 is `f09575171109e419e40c88e6b38d2c2bdb66d9e39ef7aacba3e6f94cb9299545`. A successful private durable-save receipt was then received. Canonical source readback and archival custody are owner verification, separate from the independent output peer.

## Boundaries

The original eight intake observations establish the defect separately from the ten qualification cases. Original baseline failures, timestamps and source-overlay fields remain intact; publication does not restamp them. No earlier accepted browser suite was repeated.

This component changes connection derivation only. On this branch, the existing value renderer still displays the unknown serialization fixture as a rich chip; its false connector is removed. The conditional-wrapper chip still has no connector, preserving the original behavior. This is not a claim of complete nested dependency graph support or a new source map.

When integrating the separate opaque-value renderer, the composition owner must deliberately reconcile the unknown-serialization case's display oracle and qualify it on that combined source. The ten passes here apply to the exact `4bef`/`04229` component pairing; they do not assert that the same display expectations already pass unchanged on a future combination. Integration remains with its designated owner.

The browser exercised the Vite-served source renderer. The production bundle compiled separately and was not browser-executed. The evidence does not establish native iOS, Apple Shortcuts runtime, Safari, screen-reader, complete RTL, combined-branch integration or deployment acceptance. Raw screenshots, logs and original receipts stay outside the public change.
