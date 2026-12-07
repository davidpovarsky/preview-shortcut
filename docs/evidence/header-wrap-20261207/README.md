# Complete input headers at narrow widths

The shared Receive card inherited a nowrap title rule from Framework7. The original 23-class input list occupied a 2,087.984-pixel text line inside a 298.813-pixel title at a 390-pixel RTL viewport. The card clipped the text internally while the document still had no horizontal overflow. The original website screenshot exposed this gap.

The source change scopes two wrapping rules to `#shortcut-input`: permit title wrapping, and bound the value box to the available inline width. Ordinary action headers, values, rendering logic and all JavaScript stay unchanged.

## Exact sources

- Base / accepted descriptor delivery: `afe9b289bbc0f958636cdcfdf05deeccccdbbfb0`.
- Tested implementation: `9ba2ef136756ed0978630e9de0bbcc28202aff78`.
- New actual-browser driver: `test/browser-header-wrap.mjs`, SHA-256 `2a7dab737fae34cb04a5d79b8f86f9bf7b54776aa1dfb20f9982e47203585c1d`.
- Task: [1221236899153870](https://app.asana.com/1/1219597879016953/project/1219603572114432/task/1221236899153870).
- The frozen 674-entry catalog and original seven-action Shortcuts fixture are byte-identical in both phases. Their complete hashes and all distribution file hashes are in the original receipts.

## Actual browser result

| Case | Original package | Candidate package |
| --- | --- | --- |
| Original Shortcuts input header, 390 px RTL | FAIL: one clipped text range | PASS: zero clipped ranges |
| Original Shortcuts input header, 320 px LTR | FAIL: one clipped text range | PASS: zero clipped ranges |
| Explicit synthetic opaque Hebrew/raw input labels, 320 px RTL | FAIL: six clipped text ranges | PASS: zero clipped ranges |

All three baseline failures remain in `baseline01/result.original.json`, with their original stack traces, geometry and screenshots. The same unchanged driver ran the candidate once. It used the actual built module and stylesheet in Chromium 159.0.8154.6, measuring every rendered header text node with browser Range rectangles. The candidate kept the complete labels within the visible title/card, preserved original workflow values, escaped raw markup, and produced no horizontal document overflow or browser errors. All 18 network requests were local GETs. The three candidate screenshots were visually inspected after the run.

Baseline process: exit 1, 6.901 seconds. Candidate process: exit 0, 4.966 seconds. The three new cases passed; older accepted browser/component cohorts were not replayed. These are browser package results; no Apple UI, AX, action execution, compiler acceptance, deployment or full-product acceptance is claimed.

## Actual package

One admitted `npm pack` producer completed in 26.060 seconds under its original 120-second cap. Reused dependency and npm cache paths, source-before/after pins, stdout, stderr and resource admission are retained.

- Archive: `preview-shortcut-1.3.4.tgz`, 2,395,868 bytes.
- SHA-256: `0a8bc58b03d536b0d6f58007e5f4b284f0babb1766b0326e43392a841496f843`.
- 102 package files: only `dist/main.css` changed.
- CSS grows by exactly 197 bytes; the original CSS remains intact around the insertion.
- All other 101 package files, including every JavaScript module and declaration, match the accepted descriptor package byte-for-byte.
- CSS SHA-256: `c4901b220979857aa96dfa7790fb1e885ab785ce5aabe4728548ca010099e836`.

An earlier background dispatch call returned an internal MCP error without a job identifier. Before any retry, a host read found no output directory or owned producer and the tool reported no active job. That outcome is retained in `build-dispatch-error.original.json`. The subsequent producer required an exclusively new output directory; only that one build produced the package.

## Integration boundary

The proof commit adds original evidence and this explanation without changing the tested stylesheet or browser driver. Parent PR38 and website PR4 remain frozen. Independent integration review and actual consumer adoption are separate next steps; this source change has not been published. The complete local archive remains at `/mnt/development/projects/cherri-continuous-preview-header-wrap-11243ca6/evidence/buildpack01/preview-shortcut-1.3.4.tgz`.
