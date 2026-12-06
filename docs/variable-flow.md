# Named-variable write flow

The Variables panel includes **Possible variable writes**. Expand an exact variable name, then expand a recognized use to see which stored Set Variable or Add to Variable actions may be its last write along the shortcut's branches and loops. Buttons navigate to the original read, write or enclosing group card in the same preview.

The panel preserves the original action index and reference path. Repeated references in different fields remain separate uses, even when they resolve to the same set of write actions. Names are matched exactly, including case, Unicode composition, punctuation and Hebrew text.

## What a result means

| Result | Meaning |
| --- | --- |
| One possible last write | One stored write action reaches this use in the static model. This does not determine its value or prove an actual execution. |
| Several possible last writes | Different modeled paths or loop iterations can reach different write actions. The panel does not select one of them. |
| A path may have no earlier write | The model can reach this use from the workflow entry without a recognized earlier Set or Add for this exact name. |
| Dynamic write target | An earlier Set/Add has a dynamic, missing or unsupported name. It may affect this variable; earlier known possibilities remain visible. |
| Loop paths | Reverse traversal considered a loop backedge. The same original action may represent several runtime iterations. |
| Not analyzed | Group structure, identity or an explicit analysis bound prevents a complete result. No partial candidate set is presented as a complete answer. |

**Add is a write operation, but it may preserve earlier contents.** The last write action is not a complete description of the variable's value or all value contributors. Input references and their declared types remain available in the existing shared reference inventory.

The preview does not run the shortcut. It does not evaluate predicates, repeat counts, collection contents, cancellation, early exits or external effects. Ordinary actions are modeled as continuing to the next action. These choices intentionally retain possible paths; they cannot establish actual runtime execution, values, types or definite assignment.

## Control groups

The implementation uses the existing canonical action layout. It does not repair markers or introduce a new parser.

| Stored group | Static paths |
| --- | --- |
| If with Otherwise | The two bodies are alternatives; the first body does not fall through into Otherwise. |
| If without Otherwise | Include the body and the path that skips it. |
| Menu | Every item marker is an alternative. Empty item bodies retain the incoming write possibilities. |
| Repeat and Repeat Each | Include zero iterations, body execution and backedges for later iterations. Header references are read on entry, before the body. |
| Nested groups | Preserve the enclosing branch exit, including a loop ending immediately before Otherwise or another menu item. |
| Malformed or unsupported group | Refuse flow analysis for the workflow and retain the original cards, paths and diagnostics. Multiple Otherwise markers and menu bodies before their first item are explicitly unsupported. |

Inputs are read before the write at the same action. A Set whose input refers to its own name therefore sees the preceding write, except that a loop can make that same original action a possible write from an earlier iteration.

Only named-variable uses recognized by the existing shared inventory participate. Arbitrary strings and opaque serialization envelopes are not reinterpreted as references. Action-output UUID resolution remains owned by the existing reference inventory; duplicate output UUIDs do not change named-variable action indices.

## Bounds and navigation

Analysis admits at most 4,096 actions, 128 named variables and 1,024 recognized use occurrences. Reverse traversal has one shared budget of 200,000 visited action states, and each use admits at most 128 known or unknown-target candidate write actions. A bounded-out use displays **Not analyzed**, with no partial write list. Omitted variable/use counts remain explicit, and the original reference inventory stays available.

Each expanded variable initially renders up to 50 use rows. **Show more uses** appends the next page and moves keyboard focus to its first new summary. Native details controls preserve expansion while the Variables panel is closed and reopened. Action navigation closes only the owning Variables panel and focuses the uniquely indexed card in that preview; other and nested previews retain their own state. Names use bidirectional text isolation, paths retain left-to-right presentation, and controls wrap at narrow widths.

This feature does not change the parser, byte-input API, lifecycle contract, action renderers, reference recognizers, canonical group layout or Date conditional rendering. The existing variables: false option suppresses the added panel with the original Variables controls.

## Bounded qualification

The test/browser-variable-flow.mjs driver runs the real library through Vite and Chromium. It covers sequential and same-action reads, If/Otherwise joins, missing-Otherwise paths, empty menu branches, Repeat/Repeat Each and nested branch exits, exact names, dynamic targets, opaque values, malformed groups, duplicate UUIDs, repeated paths, two/nested preview navigation, keyboard/RTL/narrow layout, lazy pages and explicit bounds. It also checks original data identity, unchanged data, every original card index and absence of form submissions.

Set PREVIEW_SOURCE, PREVIEW_EVIDENCE, PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE to the actual source, a new evidence directory and installed browser dependencies. PREVIEW_CASE_FILTER selects named cases for a bounded continuation. Original output receipts are append-only. The primary historical suite and Apple/native execution are separate acceptance obligations.
