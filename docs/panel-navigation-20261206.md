# Preview panel navigation and ownership

This component fixes the retained nested-preview pointer failure and completes Variables panel closing and keyboard focus behavior. The parser, action data, variable-flow analysis, original source-index navigation, Date rendering and package configuration are unchanged.

## Behavior

- Details and Variables controls are anchored to the actual preview root. Each root reserves space for its controls, including when another preview is embedded before its contents.
- The opened or focused panel is raised within its existing panel kind. Other previews keep their open state and expanded variable/reference/parameter contents.
- Variables has an explicit close button. Both panels accept Escape unless a nearer control already consumed the key. Closing returns focus to that panel's own opener.
- All opener/close controls are ordinary buttons; Enter, Space, pointer and touch operate through the browser's original event path. Each opener has a unique aria-controls target and accurate expanded state.
- Source buttons retain the existing exact original action-index lookup, nearest-preview-root filter, uniqueness requirement, focus and scroll. An ambiguous action index leaves the panel open. Navigation closes only the owning panel and focuses the original target card.
- Registration uses weak DOM identity maps and panel-local listeners. It installs no document listener and retains no detached preview root globally. A moved close control cannot close a different preview; rerendered roots get their own bindings.

Panels remain nonmodal dialogs. They do not trap focus or make the surrounding page inert. An open panel may cover content behind it; closing or focusing its controls changes the reachable active panel. The new behavior preserves independent nested/sibling state rather than closing other instances automatically.

## Source boundary

Base: 80c1881d56a2f403e0b585d0b5131c86bc022c6a (Preview PR33).

New production file: src/panel-navigation.ts. Existing changes are limited to the Details/Variables construction and toggle hooks in src/render.ts, the owning-panel close hook in src/reference-panel.ts, and appended panel-specific styles in src/style.css. The recorded inverse replacement proof recovers all three original files byte for byte.

The parser/catalog/metadata, main.ts, shortcut-input.ts, value.ts, action layout, reference inventory, parameter explorer, outline, variable-flow analyzer/panel and actions/if-otherwise.ts retain their original bytes. No compiler/source reconstruction, Apple/native execution, provider access, original primary 193-case gate or Date branch is included.

## Actual qualification

The original three-case causal baseline ran with unmodified production at 05:54:59–05:55:07 UTC on 2026-12-06. It produced **two failures and one existing Details control pass**, with no page errors. Inner and outer opener rectangles were identical, their panels shared the same origin, and hit testing identified the outer summary at the inner summary's click point. A normal pointer click timed out. Variables also ignored Escape. The raw original results and screenshots remain intact.

The candidate ran at 06:00:31–06:00:44 UTC using Chromium 156.0.8078.4: **14 distinct cases passed**, with no page errors and all 19 producer inputs unchanged. The original three assertion bodies are unchanged; 11 cases add normal pointer/touch, close/reopen state, Space/Tab/Escape, consumed Escape, nested tabs, exact-instance navigation, ambiguous-index refusal, rerender and moved-control guards. Every case checks original data identity, unchanged JSON values, original card indices and absence of host-form submission.

The retained 390-pixel Hebrew/RTL case now opens the inner summaries with ordinary pointer clicks and navigates to action 1 in the inner preview. It also preserves the prior independent outer keyboard-navigation behavior. The inner panel measured 326 client pixels and 326 scroll pixels. The separate touch case uses actual browser touch events; no forced click or JavaScript-generated activation is used for acceptance.

Source qualification is frozen at:

| File | SHA-256 |
| --- | --- |
| src/panel-navigation.ts | 14acd67bbc5917b79731a9658a5dfb57a706a888b92f85dbda8656cc47ec12e8 |
| src/render.ts | 8041b5b2121898ab119246d697b6f86e46070e6b44d0b29f99bd1f219302f173 |
| src/reference-panel.ts | 89aa5492910a8cc13fea87c0ff8f4c463364b45db97f187ae1cfb9a2e2909919 |
| src/style.css | 8b572b630351773a350afd6e9b0c584982dacae17f4c36dc4cf7a8fa909397cc |
| test/browser-panel-navigation.mjs | c39290d0afca1a9acc161667c4c39d5cff1b7305102cec298855056a3ce9af10 |

Baseline raw: c860fb376a52e89d51cf42233cbfd1064fab9557becf81e9a45f5c11061b90c3.
Candidate raw: 44d62535b495b35a136a30445b974dc6ba58d57f31c5999d3dacfc13c61cc3bf.
Candidate producer receipt: 356e78ce525f8f82b434cf9e3a5beee74d10f9d44c7745f697ff39e428f7c0de.

The original npm pack command ran its original prepare script (tsc && vite build) once and completed at 06:05:47 UTC; the original presentation exporter also passed. The immutable package contains 102 members, is 2,401,686 bytes, and has SHA-256 d178a5ad9f97e65f5c4bc2024779ba152e7b9bea56403e8225709fd42477ba92. Six actual entry/export/build-manifest targets were checked against the retained tarball.

Four selected interaction cases then passed against the actual packaged JavaScript and CSS over a local HTTP origin at 06:09:44–06:09:50 UTC, with no page errors and no source/package changes. The consumer resolves the entry and stylesheet from the unchanged original package.json. These are four shipping-artifact checks of existing case identities, not four additional unique source cases. Final consumer raw: a39c0b2dd0909c11f4c669536e852fcb29fa41be0a17ed904eb0be011cf9ab1e. Continuation receipt: 6f6f1852ab8eac39d6fbb2ef424e1bdc1e71bdcd18b3148c0d2e430e7ccce5f6.

The first package-consumer attempt failed in its HTTP adapter: it wrote success headers before reading a file, then tried to write failure headers on a read exception. The original error and parent receipt2b1b7a80 are retained. The continuation changes only the adapter to read bytes before sending success headers and records request outcomes; no production/assertion changes, rebuild or exporter replay occurred. Its observed favicon404 is harmless and is not retrospectively asserted to identify the earlier unlogged request.

Independent review is recorded separately in the delivered evidence manifest. Source/browser/package acceptance is not a claim of Apple runtime acceptance, native accessibility observation, product-wide acceptance or release promotion.

## Running the focused browser check

The driver requires the repository's original development dependencies and an explicitly supplied Playwright installation and Chromium executable. It starts its own local HTTP/Vite server and closes its own browser/server. Set PREVIEW_SOURCE, PREVIEW_EVIDENCE, PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE, then run:

~~~sh
node test/browser-panel-navigation.mjs
~~~

PREVIEW_CASE_FILTER may select exact case-name prefixes. Evidence output must be a new directory. Do not replay this check concurrently with another producer using the same source/cache namespace.

## Preserved preparation failures

The initial test-file authoring operation failed on surrogate encoding before a complete test file was written; the corrected ASCII JSON transport preserves the intended Hebrew/Unicode source. A first inverse-proof script attempted to invert an empty replacement without its unique anchor and failed after writing the intended production bytes. The corrected proof uses the original Details label anchor and recovers the exact base. Neither correction changes a product assertion or discards a baseline failure.

Ownership is recorded under Asana task 1221198231685191, conversation conv-4343abda95674a4aa2f067e7634dc8af, real agent agent-b677d952fe974b5cb14c8fc5bee2dfc7. The verified remote-head array contains 39 entries; the earlier chat shorthand of 38 is retained as a descriptive error, with no change to the exact base/ref evidence.
