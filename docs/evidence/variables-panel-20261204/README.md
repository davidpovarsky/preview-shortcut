# Variables disclosure: first click, instance scope and native keyboard

The variables panel now opens on the first click and responds to Tab, Enter and
Space through a native HTML button. Activating one preview affects its own panel.
The button uses `type="button"`, exposes `aria-expanded`, and retains its original
44 × 44 position and appearance in the qualified fixture.

Implementation: `60f8e0ea23fcb5963cbe847ebb41db0430249733`, based on
`a38fa898c4b122e312d321d8d8d573c9fe84b00b`. The three changed source files are
`src/render.ts`, `src/style.css` and the new
`test/browser-variables-panel.mjs`. All 222 source tree entries, three source
bodies, the sole parent and the branch ref were read back exactly after publication.
The actual receipts retain their original base HEAD and dirty source overlay;
the published source matches those input hashes.

## Cause and correction

The original toggle inspected an initially empty inline `display` value, although
CSS had hidden the panel. Its first click wrote `none` again. A document-wide
query also selected the first preview's panel. The correction reads computed
visibility and finds the panel in the activated control's own wrapper.

The original DIV trigger had no native Tab/Enter/Space behavior. It is now an
HTML button using the existing icon, label, event helper and panel. Scoped CSS
normalizes its border, font and width. Framework7's generic button width is
explicitly overridden, preserving the original compact control.

## Actual qualification

The final bounded qualification ran on 4 December 2026, 12:22:10–12:22:28 UTC.
TypeScript, the production build and shared-presentation export passed; the
exported metadata stayed byte-exact. In the same six browser cases, the base
had five failures and one passing control, while the candidate passed all six
with no page errors or skips:

- First click, close and reopen.
- Actual Tab and Enter activation, with focus retained.
- Actual Tab and Space activation, with focus retained.
- Two independent preview instances using the original Framework7 sharing API.
- Public reload detaches the old control and binds the replacement.
- Variables disabled and empty-workflow controls retain their original behavior.

Every interaction checks complete input data, real action count including
Nothing, action indices and UUIDs, authored Hebrew/decomposed Unicode names,
unchanged catalog and diagnostics, and absence of host-form submissions. All
221 baseline and 222 candidate source inputs remained exact before and after.
The real pointer and keyboard paths are used without forced clicks or mocked
handlers. The fixture positions its independent preview roots normally.

The closed initial image is byte-identical to the original base. Both controls
occupy x=32, y=32, width=44, height=44; the final fixture also requires no workflow
icon overlap or horizontal page overflow. A separate image records the opened
panel. These visual findings apply to this specific fixture and viewport.

## Retained attempts

Intake01 stopped at an overlapping host-control setup; its original receipt is
retained. Intake02 used independently positioned roots and reproduced the real
original defects. Neither intake is counted as acceptance.

Qualification01 passed the six functional cases, but image review exposed a
real visual regression: the new button inherited Framework7's `width:100%`
and covered the workflow icon. Its original sources, streams and images remain
unchanged. Qualification02 adds only the scoped width correction and geometry
checks to the same six functional cases. It resolves that regression in the
observed fixture. The two passes are not twelve distinct tests.

Independent source, delta and execution reviews are identified in
`qualification.json`. The execution reviewer read 35 original artifacts and
20 command streams, checked the full source maps and interaction snapshots,
and inspected the relevant images without rerunning the tests.

## Scope and custody

The runtime exercised the original renderer through Vite in Chromium 158.
The production bundle was built separately; it was not executed. This is not
Safari, VoiceOver, SwiftUI, physical-device or final application acceptance.
The prior eleven-case suite remains with the primary owner. No main adoption
or deployment is claimed.

Workflow data, variable values, action catalog, compiler semantics and native
editor code are unchanged. The authored-name fix is a separate component.
This branch is independently reviewable and does not add a new prerequisite
to the primary native integration gate.

Original receipts, source preimages, streams and synthetic images are retained
privately in a hash-verified archive. The public addition consists only of this
authored explanation and its compact qualification summary. No raw archive or
screenshot is added to Git.

