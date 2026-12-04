# Details dialog: first open, instance ownership and native controls

Implementation: `44dd52ffc56758f0448577ea4abeead6a6df26df`, tree `4d8e1ec482d4a18a5398b75f71c9d3e235eadbcb`, based on the frozen variables-panel implementation `60f8e0ea23fcb5963cbe847ebb41db0430249733`.

The original Details toggle compared only an empty inline display value even though CSS hid the dialog. The first click therefore left it closed. Its document-wide query also meant that a control in a second preview operated the first preview's dialog. The original open and close elements were not keyboard-focusable buttons. These behaviors were observed with actual pointer and keyboard input before editing.

## What changed

`toggleModal` resolves the live owning preview and its direct dialog/opener, reads computed visibility, synchronizes `aria-expanded` and places focus on the native close/open button. Open and close are now `type="button"` controls with accessible names. Escape is handled only inside the dialog and restores focus to its opener. The existing modal markup, original segmented helper, tabs and metadata content remain in place. Narrow CSS rules retain the original 44 × 44 opener and 28 × 28 close geometry.

Only `src/render.ts`, `src/style.css` and the new opt-in `test/browser-details-dialog.mjs` changed in the implementation. The variables-panel implementation, value codec, catalog, `src/main.ts`, compiler and native app are untouched.

## Actual verification and the retained failure

The first qualification ran the same eight methods against the original and the candidate. TypeScript, the production build and the shared metadata export passed. The original had seven failures and one passing disabled/empty control. The candidate had seven passes and one failure; its original overall exit 1 is retained.

That failure came from the screenshot helper: Playwright's default caret hiding touched all nine checkbox input styles and left `style=""`, failing the exact metadata HTML equality assertion. The installed helper source and the saved before/after HTML establish that specific effect. The test correction uses the public `caret: 'initial'` option in the two screenshots. The equality assertion remains unchanged; no product code or metadata was altered.

The second qualification ran only the affected first-pointer method against both sources. The original still failed and the candidate passed. The original seven passing methods and successful build/export are reused with exact unchanged product hashes and an exact inverse proving that their case bodies did not change. This establishes **eight distinct accepted candidate methods by composition**, not an all-eight successor run.

| Method | Accepted evidence |
|---|---|
| `details-dialog/first-pointer-open-close-reopen` | Targeted qualification02 |
| `details-dialog/native-keyboard-enter` | Original qualification01 |
| `details-dialog/native-keyboard-space` | Original qualification01 |
| `details-dialog/independent-preview-ownership` | Original qualification01 |
| `details-dialog/local-escape-and-focus-return` | Original qualification01 |
| `details-dialog/reload-uses-new-document-controls` | Original qualification01 |
| `details-dialog/original-setup-tabs-remain-usable` | Original qualification01 |
| `details-dialog/metadata-disabled-and-empty-control` | Original qualification01 |

The candidate checks retain every source action, UUID, opaque payload and actual action count, including Nothing. They preserve Hebrew, emoji, decomposed Unicode and literal HTML text; they verify zero form submissions, real original tab switching and source/catalog immutability. The initial screenshots are byte-identical across both sources and attempts. The shared presentation export is byte-identical to the inherited generated files.

Qualification01 receipt: `f80ab4974fc382f2c34f8f440eac9b964fad28393dbbb398afe043bc0787318e` (original FAIL). Qualification02 receipt: `5b885e8a1b00adc991b1cccc3418a63b9a174e9c6d93bab1c99f48a5a30b62ad` (composed bounded PASS). Full method-to-receipt and source hashes are in `summary.json`.

## Scope and custody

The browser acceptance used Chromium 158.0.8127.0 and the original source renderer served by Vite. The production build passed separately; the generated `dist` was not browser-executed. There is no old11, compiler, native iOS, device, VoiceOver, full website, deployment or primary integration acceptance claim. No new modal framework or focus trap was introduced, and multi-instance tab navigation is not claimed.

The initial failed intake's below-viewport click and both original qualification statuses remain retained. Source commit and dirty-overlay fields were not restamped after publication. The implementation owner verified the canonical parent/ref, all 223 tree entries and all three complete changed source contents. A separate independent execution review accepted the bounded eight-method composition and read the original streams, full input maps and saved images. The original intake and qualification evidence is durably retained in a private 66-member archive (65 originals plus the inventory), with all local member bytes verified. The parent coordinator confirmed the exact archive save through the private file provider. The incomplete remote transfer remains unassembled, with its original errors retained; it is not reported as a completed save. The later execution review and final publication records are retained separately. Custody and canonical Git readback are owner/coordinator verification, distinct from the independent execution review. Only these two authored summaries are added as public evidence; raw logs, screenshots, receipts and peer reports remain private.
