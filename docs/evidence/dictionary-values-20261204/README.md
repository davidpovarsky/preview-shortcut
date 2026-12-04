# Dictionary row rendering: original browser evidence

Implementation: `072466a57a4988e3ba58a83b839ee2d44c734789`, tree
`c79202cc195290bf4b68205eafb7da7596217349`, based on the frozen renderer
`d6b4dae19ce7ec5c9bddf2f55beab3196d5ec5d0`.

## Behavior completed

The original renderer assumes every Dictionary or Array field contains static
children. Its nested Dictionary path requires the Legacy double wrapper. A
canonical single wrapper, or a typed attachment whose value is a variable,
therefore causes the entire Dictionary card to fall back to raw parameters.
Unconditional scalar unwrapping also hides unknown fields beside `Value`.

The implementation recognizes both observed dictionary wrappers and the
original array and Boolean wrappers. Typed Dictionary and Array references use
the existing reference renderer, including UUID links, properties and content
type coercions. Unsupported values retain their complete JSON in the affected
row. An unknown row or an unproven key retains the complete row, including its
key and all extra fields. Other rows continue to render normally.

Only `src/render.ts`, the new `src/dictionary-value.ts`, and the new focused
browser harness changed in the implementation commit. The original value
renderer, token/range validation, List action, action registry, compiler, native
app, resource pins and deployment remain outside this successor.

The wire shapes are grounded in the original Cherri encoder at `06bc39dd`;
`originals/encoder-source-binding.json` identifies the exact Git blobs and
SHA-256 values. The browser fixtures are public synthetic values. They are not
claimed as new compiler output or Apple runtime observations.

## Actual execution

The successful qualification ran on December 4, 2026, from 10:25:16 to 10:25:28
UTC with Node 24.22.3, TypeScript 4.9.5, Vite 8.0.14, Framework7 8.3.4 and the
retained Chromium 158.0.8127.0 executable. Dependencies were reused without an
installation or lockfile change.

| Gate | Original result |
| --- | --- |
| TypeScript, original strict configuration | Exit 0 |
| Original Vite production package build | Exit 0 |
| Original shared presentation exporter | Exit 0; both output files byte-identical |
| Same eight browser cases against frozen `d6b4` | Seven failures; Legacy double-wrapper control passes; exit 1 |
| Same eight cases against the candidate | Eight passes, zero failures or skipped cases; exit 0 |

The original aggregate result is
`originals/qualification02/result.original.json`, SHA-256
`b35a09111b67f64c725df0a06bd8f26b1059c5b5b160e47013e31eebe92bc9e1`.
The baseline browser result remains a failure; it has not been relabelled as a
pass because it establishes causality.

Each case checks the actual `ShortcutPreview` and its DOM. Every fixture retains
all three workflow cards, including `Nothing`, original indices and the exact
`3 actions` count. Input JSON and the shared action registry stay unchanged.
The canonical, Legacy and mixed nested cases click the original Framework7 tree
controls and verify visible nested leaves. Variable names, UUID hrefs,
properties/coercions, raw row/value text, the five existing field labels, zero,
false, empty containers, Hebrew/emoji and literal HTML-looking text are checked.

Exactly eight new test identities are listed in
`originals/test-identities.json`. These are not added to the earlier eleven
browser identities as a claim that the old suite was rerun. The successful
browser runs preserve all 118 baseline and 120 candidate source inputs before
and after execution. Full fixtures, DOM snapshots, results and original command
streams are retained here. Four original screenshots preserve the corresponding
baseline and candidate rich-reference and nested-array views. The media remains
in separate private custody; `originals/media-custody.original.json` and the
inventory bind both its local and durable Google Cloud paths to exact hashes.
The public evidence child contains text artifacts, not raster screenshots.

The exporter still produces 74 presentation descriptors and four group
templates. Its JSON remains SHA-256
`e5d7c9b0350feff5af8524fdd9f82f7be8e88f59cb566c62b3e885093410c1bf`;
the receipt remains
`93a43d96fa33b6f605fca3c0501ab81aa7057814b901e860050cfd7bd658161f`.
These are presentation registry counts, not a replacement for the authoritative
compiler action catalog or for a workflow's actual action count.

## Original failures and review correction

The first intake attempt opened Chromium but failed before rendering because the
test page did not contain its target element. The corrected intake used the
same real renderer and recorded the original defects without modifying source.
Both original attempts remain in `originals/`.

The first qualification stopped at TypeScript exit 2, before any package build
or browser cases. The new child-count line passed a `Text` node to an existing
helper whose declared child type is `HTMLElement`. The correction sets the
same div's `textContent` directly. No type suppression or test weakening was
added. `qualification01` remains the original failed result and streams.

Independent source review also identified an unsafe malformed-key path before
qualification: the original generic value renderer can interpret a container
inside `WFKey`. The new row boundary keeps such a key and its value together as
raw JSON. Both malformed and opaque-key controls are retained in the same
row-isolation case. The final source was reread before qualification02.

## Independent review

The verbatim source and execution reviews are retained in `reviews/`. The
execution review performed 76 readback checks without rerunning tests: source
membership and hashes, the exact eight identities, original command streams,
four screenshot hashes, shared exports, visible expansion leaves and action
counts. Both the original baseline failures and qualification01 remain intact.

Source review SHA-256:
`6561710d52e91fead7f1d777aa33140d737249c63fb88751caf754961f491681`.
Execution review SHA-256:
`43b34c2125ff0799f3ea8b21131d3cfe48aa836cd771fd745b6b3a528d922b28`.
The source author also inspected the saved candidate screenshots; these show
the original web variable chips and expanded tree. That limited visual readback
is separate from the reviewer's screenshot hash checks.

## Reproduction and custody

Use an existing Playwright installation and Chromium. The output directory must
not already exist, so a repeated run cannot overwrite original evidence.

```sh
PREVIEW_TEST_ROOT=/absolute/path/to/source \
PREVIEW_TEST_OUTPUT=/absolute/path/to/new-output \
CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
node test/browser-dictionary-values.mjs
```

`PLAYWRIGHT_MODULE` may point to an existing CommonJS Playwright entry when
package resolution is unavailable. The harness creates its own temporary Vite
cache. The same test file can select the frozen baseline or the candidate.

`original-inventory.json` binds every retained original to its exact bytes and
location. `canonical-source-binding.json` connects the execution-time dirty
overlay to the later clean canonical implementation tree. Original `sourceCommit`
and `sourceStatus` fields remain unchanged. `build-output-inventory.json` binds
the retained local package artifacts without claiming a deployment. Media
transfer used bounded chunks after an oversized initial tool request was
rejected before execution; the final independent readback verified all four
PNG byte sequences. No test or source changes were needed for that transfer.

This evidence qualifies the web renderer's dictionary-row behavior. It does not
claim a native/iOS run, compiler execution, full website integration, a deployed
site, native resource adoption, or completion of the primary I/S/D/C gates.
