# Byte-safe Shortcut input

## Delivered behavior

The input path now supports an already decoded document, JSON/XML text, binary
plist bytes, UTF-8 text bytes, and exact `ArrayBufferView` ranges. The constructor
uses the same decoder as `load()`. URL loading reads bytes instead of converting
binary content to text. Genuine buffers/views from another window are accepted
without relying on `instanceof`.

The new `loadFile(Blob): Promise<boolean>` API also accepts `File`. It resolves
to true when applied and false when superseded; a current read/decode failure
rejects. Existing `load()` and `loadURL()` remain void. All three use the
existing per-instance revision ordering. Starting an invalid direct load still
supersedes earlier reads, as in the original URL implementation.

The original plist parser is unchanged. Byte inputs are copied only over the
supplied range; binary data is passed directly to that parser. Its Date and
ArrayBuffer values survive. Existing object documents retain identity and
opaque fields. Minimum root/action-list/action-identifier checks run before
document replacement; unknown action IDs, group-marker diagnostics and opaque
parameters remain with the original renderer.

Constructor options are optional according to their existing runtime defaults.
The public `name` and `url` property types now include their existing null
defaults. The final three-line correction makes the URL's existing string
coercion explicit; it changes no revision, File or parser control flow.

## Ownership and source

- Asana task: `1221196266309636`, under promotion `1220432417485023`.
- Conversation: `conv-4343abda95674a4aa2f067e7634dc8af`.
- Real agent: `agent-b677d952fe974b5cb14c8fc5bee2dfc7`.
- Branch: `next/preview-byte-input-4343abda`.
- Base: `01629c79f125dddd8e452b53b01b36e0d0a19ae5` (the delivered action outline).
- Production source: `4936cb211337802c6e84aa105779a38dd1f4725b`.

Fresh project/parent/subtask, branch/PR, Heartbeat and server ownership checks
preceded the claim. The change owns only the input/API portions of `src/main.ts`,
new `src/shortcut-input.ts`, focused tests/fixtures and documentation. Renderer,
catalog, Date owner files, the original URL harness, package/lock/configuration
and primary integration gates are unchanged.

## Executed evidence

These are separate executions with their actual scope and original failures.
They are not one combined final test run.

| Execution | Actual result |
| --- | --- |
| New 12-case browser baseline on original input implementation | 10 failed; 2 original controls passed |
| Candidate01, new browser cases | 12 passed; zero page errors; source/fixtures/parser unchanged |
| Original seven-case URL ordering harness | 6 passed; first latest-URL case timed out after 5 seconds waiting for a browser response |
| Focused first-case diagnostic before recovery | Setup failed: missing Vite; zero cases executed |
| Exact dependency recovery | Original lockfiles unchanged; npm CI and frozen Yarn installation passed with scripts disabled; original parser restored byte-for-byte |
| Original first URL case alone after recovery | Passed with unchanged assertions and 5-second timeout; real newer and older responses observed |
| Candidate01 original build | Exit 2: two genuine TypeScript errors for optional name/url and existing null defaults; later exporter/consumer commands did not run |
| Candidate02 original build and shared presentation exporter | Both exit 0; all pinned source inputs unchanged |
| Candidate02 generated public declarations consumer | Strict TypeScript check exit 0, including partial constructor options, byte-view input, void load/loadURL and Promise<boolean> loadFile |
| Candidate02 actual original exported browser bundle | Four cases passed; zero page errors; export targets unchanged |

The 12 new cases use the real renderer and original parser in Chromium. They
cover real binary/XML fixtures, Unicode/combining text, Date/Data preservation,
padded views, cross-window buffers/DataViews, constructor text, UTF-8 JSON with
BOM, native Blob/File/cross-window File, invalid input preserving the previous
document and DOM, current URL diagnostics, pending response-body ordering,
direct-load supersession, file error contracts and independent instances.

One explicitly identified Blob subclass injects a synthetic read failure to
exercise rejection/stale-error behavior. Successful file and URL cases use
native Blob/File/fetch and real local HTTP responses. No fetch, public load
implementation or parser is mocked.

The binary and XML fixtures are synthetic documents produced with Python
plistlib, checked by the original Mac plutil and read back with exact typed
equality. They are actual plist encodings, not evidence that Apple Shortcuts
ran the document.

Candidate01 and Candidate02 differ only in two class type annotations and the
explicit string conversion passed to fetch. Reverting those three lines
reproduces the exact candidate01 main.ts bytes. The decoder and browser harness
are unchanged. Candidate02 was compiled, consumed through the original
package export and exercised with binary URL input; the 12-case candidate01
run was not repeated.

## Independent review

ROOT accepted the scoped component by independent read-only review of the
production sources, exact inverse three-line delta, focused browser harness
and original execution/build/export receipts. No tests were rerun for review.
The retained original review receipt SHA-256 is
`a26b6d7336455c14f5a496f834f44489d9082ac1234d7755771f009a85b5444f`.

## Preserved interruption

During this lane, both owned node_modules directories disappeared. They were
ordinary directories, not links to another owner's workspace. Package files,
locks, source, Chromium and original receipts remained. The cause was not
established. This observation does not prove why the preceding HTTP wait
timed out.

The failed attempt, failed build, dependency absence observation and successful
recovery are retained alongside the passing executions. Recovery used only
the original locks and fresh owned caches. It changed no project dependency,
configuration or source contract.

## Artifacts and limits

`verification.json` pins production files, original execution receipts and
the actual exported build. The retained build archive contains the unchanged
package manifest plus complete generated dist: 95 members, all read back
byte-for-byte. It is not a registry publication.

This is a browser input/API delivery. There is no primary 193-case replay,
Apple AX/device execution, signed/encrypted Shortcut decoder, CommonJS/SSR
qualification, npm registry publication, integration merge, TestFlight upload
or product-release acceptance in this lane.

## Focused reproduction

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.js \
CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
PREVIEW_SOURCE=/absolute/path/to/checkout \
PREVIEW_EVIDENCE=/new/empty/evidence-directory \
node test/browser-byte-input.mjs
```

The harness requires a new evidence directory. `PREVIEW_CASE_FILTER` accepts
comma-separated case-name prefixes for a concrete focused check. It records
exact source/fixture/parser hashes before and after execution. The original
build and presentation export commands remain unchanged.
