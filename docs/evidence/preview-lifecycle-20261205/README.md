# Preview instance lifecycle and target ownership

This component prevents an older mounted preview from overwriting or clearing a newer preview in the same DOM element. The ownership key is the actual element, so selector aliases share ownership and replacing a node with the same ID does not retarget an older request.

## Changes

The new lifecycle helper records one current instance per element. A valid new instance supersedes the previous owner. Constructor input is decoded before ownership is acquired, so an invalid constructor cannot revoke the existing preview.

`cancelLoad(): void` invalidates pending URL/File completion while preserving current data and display. The instance remains reusable. It is logical cancellation; underlying I/O may still finish.

`destroy(): void` is terminal and idempotent. It invalidates pending completion and removes only the current instance's captured top-level rendered nodes still attached to its element. Superseded instances cannot clear newer content; host replacement nodes remain. The same data object remains readable. Explicit loading/rendering through an inactive instance throws; already pending superseded File work resolves `false`.

The existing Framework7 singleton is reused when no explicit instance is supplied. Preview teardown never destroys or resets shared/external Framework7. The original render body is byte-identical after reversing its new indentation level; the byte decoder, renderer module, parser and dependencies remain unchanged.

## Source

- Base: `4788a0a680e91cefeca83792b5ad6a79af652647` (Preview PR30).
- Source commit: `b3d2ed41b640509335131da0c781ef68e19a7545`.
- Branch: `next/preview-lifecycle-4343abda`.
- Asana: [1221196212557114](https://app.asana.com/0/0/1221196212557114/f).
- Exact file hashes, original receipt hashes and archive records are in [verification.json](verification.json).

## Actual verification

| Execution | Observed result |
| --- | --- |
| Original baseline, real HTTP/File/DOM | 13 cases: 12 FAIL and 1 PASS |
| Candidate source, same bounded harness | 13 PASS; zero page errors; all 7 pinned inputs unchanged |
| Original package build | Exit 0 |
| Original shared presentation exporter | Exit 0 |
| Strict generated-declaration consumer | Exit 0 |
| Consumer of the actual exported bundle | 4 PASS; zero page errors; all 5 export targets unchanged |
| Independent source and evidence review | Accepted; reviewer did not replay tests |

The browser cases cover selector aliases, stale URL and native File work, replacement nodes, new URL ownership before response headers, independent targets, reusable cancellation, current/stale read errors, invalid constructors, terminal explicit methods, default Framework7 reuse and own-node teardown.

The four compiled-consumer cases are separate from the 13 source cases. They also exercise an actual original-renderer exception after a partial header is inserted, then verify teardown removes the partial owned output while preserving host content. No renderer was mocked for that observation. One source test explicitly injects a Blob read error for the error-handling contract.

The source review and later baseline/build addendum are preserved as separate original files. The first receipt's initial scope exclusions were not rewritten.

## Evidence and limits

Closed private bundle: `preview-lifecycle-evidence-b3d2ed4.tar.gz`, 2492505 bytes, SHA-256 `87f21f7fcb237606eeb98c6bee0831d6c0db3f7f90d4e9b7da8f3157b61eb421`; all 55 members were read back and matched. It includes original failed baseline evidence, candidate/build receipts, source snapshots, original controllers, generated package output and both independent receipts. The later GitHub publication receipt is a separate appendix.

The primary 193-case gate, Date/Between scopes, Apple Shortcuts/AX, native application, full CI, npm publication, signing and TestFlight were not run or accepted by this component. The task remains open for original integration ownership. Remote encrypted archive delivery has not been verified.
