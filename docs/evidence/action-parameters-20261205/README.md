# Per-action parameter explorer — bounded verification

Source: `4ffc042218969dc87d5f91617ff957e62684f17e` on `next/preview-action-parameters-4343abda`.
Base: `127f51166220798180ee5ac451421519ad150ee6` (released lifecycle PR31). Asana: `1221196184307356`.

## Product change

Details now provides **Parameters** for each original action in the action
outline. The panel preserves the exact action index, stored key and escaped
JSON Pointer, optional catalog label, primitive/container type, value and
canonical group context. It exposes parameters omitted by compact action cards.
Objects/lists are expanded lazily. Native dates and exact binary view ranges,
unknown envelopes, falsey values, missing fields and cyclic in-memory input have
explicit presentations. Shared dynamic-reference recognition retains unresolved
and ambiguous identities. Keyboard return/navigation remains scoped to the
selected preview and dialog, including nested previews. Selection and expanded
collections survive action switching and Details reopening.

Only the new helper, optional outline callback, Details integration, scoped CSS,
focused browser harness and README changed. Original parser, reference modules,
action renderers and reserved Date semantics stayed byte-identical to the base.

## Original observations and corrections

| Gate | Original result and accepted scope |
| --- | --- |
| First baseline | 13 nonpass records. Eleven explicit missing-feature failures; the first case timed out at cold Details readiness, and the original control used an incorrect direct-child selector. These are retained without assigning all thirteen to product defects. |
| Focused baseline correction | First feature explicitly FAIL after dependency warmup. An interim control PASS asserted zero direct children and is not credited as presence proof. The next one-case control used the actual nested Variables selector and PASS. |
| Initial candidate | 13 PASS, 0 page errors, eight pinned inputs unchanged, helper `4047dbb3…`. |
| Unicode boundary negative | One real FAIL: a 65,535-unit safe prefix left the Show more button enabled against a raw 65,536-unit limit. |
| Final delta | Three PASS: canonical group/diagnostic context, nested-dialog keyboard return, and the corrected Unicode boundary. One production line normalizes the cap with `safeTextEnd`; helper `f158847e…`. |
| Build and shared export | Original `npm run build` and original `scripts/export-presentation.mjs` both exit 0; 18 pinned inputs unchanged. |
| First compiled consumer | Failed before any case because the second unpositioned host intercepted the first Details opener. Original package CSS uses absolute controls and viewport dialogs; those blocks are unchanged from base. |
| Corrected compiled consumer | Four PASS, 0 page errors, all six declared export/type targets unchanged. Only the private host fixture gained existing positioned wrappers and normal one-dialog-at-a-time closure; no source/artifact change, forced clicks, timeout increase or rebuild. |
| Independent source peer | ACCEPTED_SCOPED_COMPONENT; exact helper, integrations, protected source bytes and original receipts reviewed. Reviewer did not execute tests. |

There are **16 distinct source-browser PASS identities across the initial 13 and
final three delta runs**, plus **four separate compiled-consumer PASS identities**.
There was no combined final 16-case run, primary193 replay or native test run.
The first technical admission timeout occurred during an optional syntax probe
before the build producer started; its original receipt is retained separately.

The RTL browser case used a 390px viewport and measured the parameter panel as
358px wide with equal client/scroll width. Its screenshot is retained; this report
claims the DOM measurement, not a manual image review or Apple device observation.

## Display boundaries

Collections page by 100 fields, with at most 2,000 displayed fields per action and
32 nested levels. Text pages by 4,096 UTF-16 units up to the safe 65,536-unit boundary;
a prefix may be one unit shorter to retain a whole surrogate pair. Binary data
pages by 64 bytes up to 4,096 bytes. Original counts and explicit limit notes remain
visible; accessors/functions are not evaluated and stored input is not changed.
A cycle reports the actual ancestor path. Unsupported wire envelopes remain raw
stored data; types do not claim observed runtime values.

## Reproduction and retained evidence

The public harness is `test/browser-action-parameters.mjs`. In an isolated checkout
with the original lockfile dependencies and an existing Playwright/Chromium:

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.js \
CHROMIUM_EXECUTABLE=/absolute/path/to/chromium \
PREVIEW_EVIDENCE=/new/absolute/evidence-directory \
node test/browser-action-parameters.mjs
```

The exact private producer/controllers, original stdout/stderr/JSON, frozen
snapshots, screenshot, built package and independent peer receipt are retained
in the delivery bundle. Its 129 members were individually read back
and hash-compared; file mode is `0600`.

- Private evidence bundle SHA-256: `2a96af04342e0a25578a6cdc58c99c66aa718bce68bac043e79e60dd6a9442fe` (2754467 bytes).
- Original built package SHA-256: `e8f92f3d9d96c14766f7bb11993df030535aa612f1671dfb2e2d648747c7e385` (2389128 bytes; 97 members).
- Independent source peer SHA-256: `e84ec3cd1755ba75df061e54b63c92ed333ac1749bbc7655180abe96a78e3ddd`.
- Machine-readable receipt index, hashes and exact case identities: `verification.json`.

This is an isolated component delivery for integration. It does not accept the
whole product, original179/56/193 gates, native rendering, actual Shortcuts AX,
signing or TestFlight. No remote archive upload is claimed.
