# Original V2 carrier and reference navigation correction

The website consumer exposed three concrete problems in the original shared renderer: an unnamed ActionOutput displayed `undefined`; an exact conditional input with the `Type: Variable` discriminator appeared as raw object text; and original action-header HTML serialization discarded the existing reference click listener.

Source `b88415de42ef1490138e460fd24dc8c77d1caf8a` fixes only the strict known wrapper recognition, absent output label and preservation of live header children. It keeps authored labels exact, unknown fields visible, the original item-title markup, original owner-scoped navigation and the compiler artifact unchanged. `Action Output` is a generic fallback, not an invented Apple result name.

## Evidence and reuse

The retained current-compiler example comes from the single source/output generation recorded in `test/fixtures/current-v2-carriers.json`. No compiler call was repeated for this renderer work. The original package baseline failed both new display cases. First corrected package evidence has three passing cases and one real navigation failure; the exact existing navigation case passed after the live-node header correction. Five opaque carrier mutations remain fully visible; authored Unicode/HTML-like labels, missing source UUID and the old untyped wrapper are preserved. The three passing value cases are retained across the unchanged value source; they were not replayed. A separate current website consumer run exercised the final actual packed module, original source, panels and pointer source navigation.

`qualification.json` identifies each selected original receipt and its source. The original failures and process records remain retained in the encrypted development-evidence workflow; this public document does not replace them. The accompanying package is the actual npm pack result of the original prepare/build script. Its source, package hashes and all 102 file hashes are recorded. CSS, license and public type declarations remain unchanged.

The new browser fixture runs with `PREVIEW_SOURCE`, `PREVIEW_PACKAGE_DIR`, `PREVIEW_EVIDENCE`, `PLAYWRIGHT_MODULE` and `CHROMIUM_EXECUTABLE` pointing to explicit local inputs. `PREVIEW_CASES` may select the named finite cases when continuing a concrete failed case. No test assertion or original component suite was weakened. Source Maps, the native Swift renderer, Apple runtime/AX observations, signatures and complete product acceptance are separate gates.
