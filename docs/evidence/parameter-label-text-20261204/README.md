# Literal parameter labels in Preview Shortcut

Parameter names and catalog labels now retain their literal text in generic
action cards. Previously, `renderParameters` passed them to the HTML string
overload of `renderListItem`. A name such as `<b>Keep</b>` became a bold element
whose visible text omitted the delimiters. Entity spellings could also change,
and a tag-only name could lose all visible text.

The change creates the existing `.item-title` element with `textContent` and
passes that element through the original helper. An empty label still creates
no title node. The general helper and internal header markup API are unchanged.
Action values, raw Shortcut data, catalog generation and provider metadata
mapping are unchanged.

## Source

Implementation:
[`cbc267681362d5b73658f1eddc983522745fac07`](https://github.com/davidpovarsky/preview-shortcut/commit/cbc267681362d5b73658f1eddc983522745fac07)
(tree `9caed924495ed69c638f88f0a8adf34b88212f02`), a child of frozen Input
`831b0b1d60677372c645aa062a96754e7f25e30c`.

Only `src/render.ts::renderParameters` and the new
`test/browser-parameter-label-text.mjs` are implementation changes. The owner
read back all 241 canonical leaves, both changed bodies, the parent and branch
refs. That publication check is separate from the independent test-output
review. The original execution receipts still identify the admitted parent
and dirty overlay; they were not restamped after publication.

## Original failure and focused qualification

A separate original-only probe on clean
`63cd7f4172db3cd839e03bf96c46e29d6924428d` observed two label losses and two
controls. The `renderParameters` function was byte-identical on that source,
the Input parent and the observed primary integration source. The earlier
parameter-label lookup fix chooses the correct string; this change preserves
that string when it reaches the DOM.

One qualification ran on 2026-12-04, 17:37:20–17:37:36 UTC. TypeScript,
production build and shared-presentation export each exited zero. The same six
browser case identities ran on the original parent and the candidate:

| Case identity | Original | Candidate |
| --- | --- | --- |
| `raw-key-markup` | FAIL | PASS |
| `declared-label-markup` | FAIL | PASS |
| `plain-label-control` | PASS | PASS |
| `empty-label-control` | PASS | PASS |
| `entity-and-tag-only-labels` | FAIL | PASS |
| `reload-removes-previous-label-elements` | FAIL | PASS |

There are **six distinct cases and eight observations per lane**. The four
intake identities form the core; entity/tag-only transformation and actual
public-load element replacement cover two additional concrete risks. The
intake is not counted as another qualification suite. All original failures,
command exits and output streams remain retained.

Every observation preserved the original Shortcut JSON, metadata and catalog
JSON, UUIDs and order, all three actions including Nothing, and the displayed
count of three. The Text and Nothing card HTML and parameter value HTML were
identical across lanes. The plain and empty controls retained identical HTML
and bounds; the plain-control PNG was byte-identical. Public `load` retained
the host, replaced the inner root and detached the previous label nodes.

All 240 original and 241 candidate source files and 31 bound inputs remained
unchanged before and after execution. The generated presentation files remained
byte-exact. No earlier accepted suite was replayed.

Qualification receipt:
`f8bdc7586fe045d7911917d45c50e5d912a6bdde08af5e66bd55d325adbc937f`.
The complete identities, source hashes and original receipt bindings are in
`qualification.json`.

## Evidence and limits

The source/driver peer is
`f795005950adfdb3cea2c0049e50157f35c44d718464cc49aabc5f636132906a`
(41 checks, 496 file reads). Original-output review and durable private custody
are recorded separately. The original-output peer is
`a7b6c7efea77f580a7131569a18a5bfcaac4cc7bcac7c90893f4cfc69807907c`
(203 checks, 520 file reads). It checked all source maps and bindings, the
original streams, six identities and saved media without importing or replaying
the project. It viewed three retained images; the unchanged plain-control pair
was byte-identical. The private archive contains 68 retained records plus its inventory (69 members),
668,514 bytes, SHA-256
`94c83015cded3538dce4d0a6a009e8f7a58f0b66386d41b834fc04969ce9a616`.
The owner verified every member byte/hash/CRC and received successful durable-save
confirmation. Raw receipts, media, internal paths and provider identifiers are
excluded from public Git. Later publication and wording-review records are
retained in a separate closing addendum.

Browser acceptance exercised the actual Vite-served renderer. The production
dist built separately and was not browser-executed. The fixtures use synthetic
public metadata and string parameter names; they do not invent Apple parameter
contracts or establish behavior for arbitrary non-string metadata.

The result does not qualify combined integration, Apple runtime, SwiftUI,
Safari, full RTL or accessibility, signing or deployment. It is a literal text
presentation fix, not a general HTML security audit. Primary integration and
provider metadata insertion remain separately owned.
