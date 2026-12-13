<img width="2067" height="834" alt="332997475-58b32090-8757-41f6-9114-5badf42139ee" src="https://github.com/user-attachments/assets/383f172b-ccfe-45f5-9033-1fa7422bac8f" />

# Siri Shortcut Preview for the Web.

[![Build with Vite](https://github.com/electrikmilk/preview-shortcut/actions/workflows/vite.yml/badge.svg)](https://github.com/electrikmilk/preview-shortcut/actions/workflows/vite.yml)
[![License](https://img.shields.io/github/license/electrikmilk/preview-shortcut)](https://github.com/electrikmilk/preview-shortcut/blob/main/LICENSE)
[![Version](https://img.shields.io/npm/v/preview-shortcut)](https://www.npmjs.com/package/preview-shortcut)

Preview Shortcut renders a fairly accurate Siri Shortcut preview from JSON or property list (PLIST) Shortcut data. It works across frameworks, rendering to a single HTML element.

- Accepts JSON or Property List (.plist) data (will support encrypted in the future).
- Agnostic to any framework, written in vanilla TypeScript.
- Displays Shortcut metadata like the icon, inputs, details and setup.
- Click action references to jump to that action.
- Dark mode support.

Sites that use it:
- [cherrilang.org](https://cherrilang.org)
- [playground.cherrilang.org](https://playground.cherrilang.org)

## Usage

### Install

NPM:

```console
npm i preview-shortcut
```

Yarn:

```console
yarn add preview-shortcut
```

### HTML

```html

<div id="shortcut-preview"></div>
```

### Load a Shortcut

```typescript
import 'preview-shortcut/css';
import {ShortcutPreview, type ShortcutInput} from 'preview-shortcut';

const shortcut: ShortcutInput = {
    WFWorkflowName: 'My Shortcut',
    WFWorkflowActions: [],
};

const preview = new ShortcutPreview({
    data: shortcut,
    header: true,
    meta: true,
});

// A URL can be used instead of data:
const remote = new ShortcutPreview({
    selector: '#remote-preview',
    url: 'https://example.com/example.plist',
});
```

The constructor uses the existing option defaults; provide `data` or `url`.
The exported `ShortcutInput` type describes synchronous input:

| Input | Constructor `data` / `load()` | Notes |
| --- | --- | --- |
| Decoded document object | Yes | Retains the same object and opaque metadata/parameter values. |
| JSON or XML plist text | Yes | Uses JSON parsing and the original plist parser. Existing OpenStep parser support is retained. |
| `ArrayBuffer` | Yes | Accepts binary plist, UTF-8 JSON and text plist bytes. |
| `ArrayBufferView`, including `Uint8Array` and `DataView` | Yes | Reads only the view's byte offset and length; padding outside the view is excluded. |
| `File` or `Blob` | Use `loadFile()` | Asynchronous API with an explicit completion result. |

Genuine buffers and views from another browser window are supported. Byte
inputs are copied for decoding without changing the caller's bytes. Binary
plists go to the original parser as bytes, preserving its date and data values;
they are never converted to text and then reconstructed.

```typescript
// Existing synchronous API: returns void and throws on a current input error.
preview.load(jsonText);
preview.load(xmlText);
preview.load(binaryArrayBuffer);
preview.load(bytes.subarray(start, end));

// Existing URL API: returns void; current fetch/parse errors reach the logger.
preview.loadURL('https://example.com/example.shortcut');

// New API: File extends Blob, so either can be supplied.
try {
    const applied = await preview.loadFile(fileInput.files![0]);
    if (applied) {
        // This file was decoded and rendered.
    }
    // false means a newer load superseded this file.
} catch (error) {
    // A current file-read or input-decoding error.
    console.error(error);
}
```

All input methods share ordering **within each preview instance**. A newer
`load()`, `loadURL()` or `loadFile()` supersedes older pending reads. Those
reads may finish, but they cannot replace the newer document. A superseded
`loadFile()` resolves to `false`, including when its read fails; a current
read or decoding failure rejects. Starting an invalid direct load also
supersedes older reads, matching the existing URL ordering behavior.

Input decoding and minimum shape validation happen before document replacement.
A malformed serialized input, non-document root, invalid action-list shape or
non-string action identifier throws without changing the previous data or DOM.
This check does not rewrite opaque fields or repair group markers; the existing
renderer and its presentation diagnostics handle those values. Raw JSON and
plist payloads are supported. Signed/encrypted Shortcut containers are not
decoded.

### Mounted previews, cancellation and cleanup

A preview is bound to the **actual Element selected at construction**. The
container must exist and be connected. Different selectors that resolve to the
same Element share one current owner: constructing a valid new preview
supersedes the previous instance. A previous owner never becomes active again
when the newer one is destroyed.

Replacing a DOM node with another node that has the same ID does not redirect
an older pending load to the replacement. Create a new instance for a new
container; changing a selector string does not retarget an existing instance.

```typescript
// Ignore pending URL/File results while retaining this document and view.
preview.cancelLoad();

// The instance remains usable after cancellation.
preview.load(nextDocument);

// Dispose this mounted preview. Repeated calls are harmless.
preview.destroy();

// A remount gets a fresh instance and ownership.
const remounted = new ShortcutPreview({
    selector: '#shortcut-preview',
    data: nextDocument,
});
```

`cancelLoad(): void` is reusable. It invalidates pending reads without clearing
the current data or DOM. The network/file operation may still finish; its result
cannot be applied and its stale error is not reported. A pending `loadFile()`
resolves to false when canceled.

`destroy(): void` is terminal and idempotent. It invalidates pending work and,
only while the instance still owns its target, removes the top-level nodes
rendered by that instance. Host-added children and replacement content are
preserved. It does not clear a newer owner's view or erase the retained
`data` object. Calling `cancelLoad()` after teardown is harmless.

An explicit `load()`, `loadURL()` or `preview()` on a superseded/destroyed
instance throws a clear lifecycle error; a new `loadFile()` call rejects.
Already pending work is ignored, and an already pending File load resolves to
false. Active instances retain their existing parsing/error behavior.

Constructor input is decoded and checked before taking ownership, so an
invalid new constructor does not revoke the valid existing preview. URL
constructors take ownership before the response arrives, retaining the
existing display until their own document renders.

The actual existing Framework7 application instance is reused when available,
including for default mounts and remounts. An explicitly supplied application
is retained as supplied. Preview cancellation/teardown never destroys or
resets the shared application, its styles or its global resources.

[Learn more on the project wiki.](https://github.com/electrikmilk/preview-shortcut/wiki)

### Inputs, No Input

<img width="449" alt="Inputs" src="https://github.com/user-attachments/assets/3582fe8e-0940-4746-9150-e55cbe6b4c13" />

### Details and Setup

Clicking on the info circle will pop a modal containing Details and Setup tabs similar to the Shortcuts app.

<img width="346" alt="Screenshot 2025-05-04 at 22 49 58" src="https://github.com/user-attachments/assets/366d025a-421d-4e2b-a92c-9d5ec1dfba43" />

<img width="479" alt="Screenshot 2025-05-04 at 19 19 22" src="https://github.com/user-attachments/assets/9e1ed15f-74a8-45aa-a65a-bd39fef59dba" />

### Inspect every stored action parameter

Open **Details**, find an action in the action outline and choose **Parameters**.
The explorer keeps the original action index, action identifier and control-group
context. It shows stored parameter keys even when the compact action card only
renders a selected subset. The original key and escaped JSON Pointer path remain
visible alongside an available catalog label.

Expand objects and lists to inspect their actual stored fields. Empty text,
`false`, `0`, negative zero, `null`, absent fields and empty collections remain
distinct. Genuine date and binary values have explicit types; binary views show
only their own byte offset and length. Unknown serialization envelopes remain
inspectable as stored fields, with their declared serializer name shown without
inventing a decoded value.

The action's dynamic references reuse the shared reference inventory. A unique
producer can be reached with its keyboard-accessible navigation control;
conflicting or unresolved identities stay explicit. **Go to original action**
returns to the exact source-index card in this preview. **Back to action list**
returns focus to the selected action, or to the outline search if that row is
filtered out. Selecting another action or reopening Details preserves the
selected action's collection expansion state until the preview is rendered again.

Keys, labels and values are rendered as text. Hebrew, other right-to-left labels,
quotes and unusual Unicode keys keep their original spelling; paths are displayed
left to right. The explorer does not edit the document or reconstruct source.
Its displayed types describe the stored values, not values observed at runtime.

Large or in-memory documents have explicit display limits:

| Content | Display behavior |
| --- | --- |
| Collection fields | 100 fields per page; at most 2,000 displayed fields per action. |
| Nested collections | At most 32 levels; an explicit note marks deeper data. |
| Text | 4,096 UTF-16 code units per page, up to a 65,536-unit boundary; the final prefix may be one unit shorter to keep a surrogate pair intact. |
| Binary data | 64 bytes per page, up to 4,096 bytes. |
| Cycles | The original ancestor path is shown; the cycle is not expanded. Repeated non-cyclic objects remain independently inspectable. |
| Accessors and unsupported in-memory values | A diagnostic is shown without evaluating an accessor or calling a function. |

The displayed count and limit notes identify data that has not been displayed;
the original input is retained. With multiple previews on one host page, give each
host its own positioning context (for example, `position: relative`) for the
existing absolute-positioned Details/Variables controls, and close one Details
dialog before opening another.

### Dark Mode Support

<img width="449" alt="Dark Mode" src="https://github.com/electrikmilk/preview-shortcut/assets/4368524/9cac0dc7-945c-4ada-804e-5c3e447f0fc3" />

## Work in Progress

- [x] ~~Framework7 needs to be bundled: instead of borrowing only what we need, we need to bundle and purge what we
  don't use.~~
- [x] ~~Inline variables are not properly handled.~~
- [x] ~~Plans to display more metadata about the Shortcut, like what inputs it accepts, etc.~~
- [ ] Most actions are not defined, meaning raw action data shows up instead, or they do not look exactly like what they
  look like in the Shortcuts app.
- [ ] Optional components for JS frameworks instead of having to use a DOM selector.

These are growing pains and are planned to be resolved.

## Dependencies

### Colors

Colors are either picked from the Shortcuts app on Mac, pulled from the official Apple color palette, or from [Framework7](https://github.com/framework7io/framework7).

### Icons

This package uses [Framework7 Icons](https://framework7.io/icons/) to achieve somewhat similar icons to what is
available on Apple Platforms, as the official icons (SF Symbols) can only be used under license. The glyphs for Shortcut icons are provided by [atnbueno/shortcut-icons](https://github.com/atnbueno/shortcut-icons) under the MIT license.

### Styling

This package includes CSS from [Framework7](https://github.com/framework7io/framework7) to make it look as close to iOS
as possible with some custom styling added on top to make sure it also looks as close to the Shortcuts app as possible.

### Renderer-neutral presentation export

Run `npm run export:presentation` with Node 22.17 or newer. The exporter loads
the web registry and projects the shared header fields and group templates to
JSON without invoking any web render callbacks. The receipt records the file
SHA-256 and the actual descriptor and template counts. Browser-only layouts
and artwork remain in the web renderer. The glyph names refer to
[Framework7 Icons](https://github.com/framework7io/framework7-icons/blob/master/LICENSE).

### Group layout and presentation diagnostics

The preview retains one card per original workflow action, including `Nothing`
and all group markers. `ShortcutPreview.diagnostics` reports zero-based source
action indices for unmatched, incomplete or malformed group markers and for a
specialized card that needed the full parameter fallback. The rendered root's
`data-action-count` is the original workflow action count; cards expose their
original `data-action-index`. Loading another shortcut resets these diagnostics,
group nesting and action connections.

The exported `layoutActions(workflow, definitions)` is a DOM-free projection of
the original sequence. Its group contracts come from the existing presentation
definitions. It preserves malformed markers with diagnostics instead of
repairing or removing actions. Rich text attachments use their exact UTF-16
ranges; unsupported attachment data remains visible as the complete original
value.

### Regression verification

Run `npm test` and `npm run build` for the pure layout, rich text, catalog and
TypeScript checks. The optional real-browser gate requires an existing
Playwright installation and Chromium:

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs \
CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
node test/browser-preview-regression.mjs
```

Omit either variable when Playwright can resolve its own package or browser.
`PREVIEW_TEST_ROOT` may point to another checkout to run the same browser cases
against a prior revision. The harness uses its own temporary Vite cache and
does not modify the selected source checkout.

## Canonical Cherri action metadata

Pass the original version-2 catalog returned by Cherri's `--actions-json`
or `actionCatalog` API to `registerActionCatalog` before mounting a preview:

```typescript
import {registerActionCatalog, ShortcutPreview} from 'preview-shortcut';

const catalog = await (await fetch('/assets/cherri-actions.json')).json();
const projection = registerActionCatalog(catalog);
const preview = new ShortcutPreview({selector: '#preview', data: shortcutBytes});
```

This uses the existing metadata-aware generic cards, action navigator, parameter
explorer and reference inventory. Specialized action renderers retain their
original precedence. The adapter does not infer icons, colors, new Apple
identifiers or runtime results.

Catalog aliases can share a Shortcut action identifier while describing
different operations. A title is used only when every alias agrees; a stored
parameter label is used only when its declared names agree. Conflicting fields
are reported in `projection.conflicts`, and the original identifier or
parameter key remains visible. An absent title never produces a blank generic
card header. Keyless language arguments do not become plist fields.

The complete catalog is validated before registration. A malformed catalog
cannot partially replace previously registered metadata. `actionMetadataFromCatalog`
performs the same projection without changing the existing registry.
Registering a complete catalog replaces its previous projection, so removed or
conflicted entries cannot retain stale titles. Explicit host metadata registered
with `registerActionMetadata` keeps precedence; `clearActionMetadata` clears
both sources. This remains an explicit, host-wide registry. The caller is
responsible for selecting the current compiler catalog.

The retained full674 catalog and three original workflow fixtures support new
focused consumer controls in `test/catalog-metadata.test.ts` and
`test/browser-catalog-metadata.mjs`. These are presentation checks; they do not
establish Apple device, App Intent enum or Inspector AX acceptance.


[מפת הקוד · Project code atlas](CODE_ATLAS.md)
