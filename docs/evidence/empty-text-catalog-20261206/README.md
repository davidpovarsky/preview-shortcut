# Explicit empty text in packaged preview cards

An authored empty string is a real parameter value. The accepted Shortcuts
fixture contains an explicitly empty title in Add Shortcut to Home Screen.
Before this change, the card displayed the missing-value placeholder "title",
although the original parameter was present.

The renderer now shows two quotes with the accessible label **Empty text** for
literal empty text and the two already recognized text-token forms. Missing
values keep their existing placeholders. Unknown or extended envelopes keep
their complete raw representation; the renderer does not rewrite the workflow.
The existing Parameters explorer already uses quoted empty text.

## Qualification

The exact previous package reproduced the placeholder defect. The original
npm pack preparation then built the candidate with TypeScript and Vite. Only
dist/main.js and dist/main.mjs differ among 102 package files; CSS, metadata,
types and assets remain byte-identical.

Five new packaged Chromium controls passed once, with zero page errors and all
383 pinned inputs unchanged:

- The original seven-action Shortcuts graph shows its empty title and preserves
  all six producer references, including a real click to the producer.
- Literal and both recognized token empty strings remain distinct from absent
  values; zero, false and literal Unicode/HTML characters retain their meaning.
- Four unknown, extended or malformed envelopes retain every raw field.
- The original 16-action Freeform graph retains its exact Shape envelope,
  empty media array, Hebrew text and 12 producer references.
- The original 17-action Preview graph retains decimal sizes, false flags,
  page arrays and 15 producer references.

The three workflow files are byte-identical copies of already qualified compiler
artifacts. No compiler or Apple runtime was invoked in this delivery. These
browser checks do not close the remaining native enum or runtime gates.
The qualification JSON binds source, package, baseline and five actual results.
An earlier host-fixture JavaScript naming collision is retained separately; it
failed before any product assertion and was corrected before the causal baseline.

## Reproduce only these controls

Use the repository's existing dependency installation and the original package
build, then supply the extracted package and an empty evidence directory:

~~~sh
npm pack --json --pack-destination /tmp/preview-package
PREVIEW_PACKAGE_DIR=/path/to/extracted/package \
PREVIEW_EVIDENCE=/path/to/new/evidence \
PLAYWRIGHT_MODULE=/path/to/playwright \
CHROMIUM_EXECUTABLE=/path/to/chromium \
node test/browser-empty-text-catalog.mjs
~~~

The control serves the actual package and fixtures over a local HTTP server and
uses the public preview API. It records screenshots and source/package hashes.
It never executes the represented Shortcuts actions.
