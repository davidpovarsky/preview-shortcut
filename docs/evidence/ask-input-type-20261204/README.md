# Preserve Ask input type labels

The AskForInput preview could hide a content type when the existing label table had no entry. It also read inherited object properties: `constructor` produced `[Unsupported Value]`, and `__proto__` produced `{}`. The isolated fix uses a label only when it is an own property of the original table; otherwise it displays the exact authored string.

Implementation: [`a613b858cf2362fba3fd4c9bcc1761c8e4aee078`](https://github.com/davidpovarsky/preview-shortcut/commit/a613b858cf2362fba3fd4c9bcc1761c8e4aee078), based on `c28b4738eb3d1cb39ded3695c19ec0307816ee8e`. Only the AskForInput ItemClass lookup in `src/render.ts` and the new `test/browser-ask-input-type.mjs` changed. The existing twenty-class table, behavior guards, `renderValue`, `renderInputs`, headers, catalog and other renderer bytes remain unchanged. No new type mapping is invented: `WFBooleanContentItem` remains that exact string.

## Actual bounded result

One TypeScript check, production build and shared-presentation export passed. One baseline/candidate browser comparison then ran the same six case identities, with six observations per lane. Four original failures were reproduced, both original controls passed, and all six candidate cases passed. The five original command exits are `0 / 0 / 0 / 1 / 0`; the baseline remains an original failing result.

| Case identity | Original display | Candidate display | Baseline / candidate |
| --- | --- | --- | --- |
| `compiler-boolean-class` | Type chip absent | `WFBooleanContentItem` | FAIL / PASS |
| `unknown-literal-class` | Type chip absent | Exact `WFCustomשלום<b>type</b>` text | FAIL / PASS |
| `inherited-constructor-class` | `[Unsupported Value]` | `constructor` | FAIL / PASS |
| `inherited-prototype-class` | `{}` | `__proto__` | FAIL / PASS |
| `known-text-control` | `Text` | `Text` | PASS / PASS |
| `missing-class-control` | Only `Ask For` | Only `Ask For` | PASS / PASS |

The actual constructor/public-load sequence preserved all three actions, `Nothing`, UUIDs, action count, original JSON, card bodies, metadata and type table. The unknown markup-shaped string stayed literal. Both controls retained identical HTML and geometry; the known Text screenshot pair was byte-identical. Six PNG files were retained privately. The generated shared-presentation export matched its original bytes.

The comparison binds every admitted baseline/candidate source file (249 / 250) and 32 additional inputs before and after execution. Original receipt SHA-256: `7d73cd75aa1951d1cce32894e06172335cd9afc49d6ec9e7fc428bd8f939fb43`. Its `c28b` source commit and dirty candidate overlay remain unchanged; later canonical publication is a separate binding.

## Evidence and review boundaries

The original discovery used the same six fixtures: four losses and two controls. It is separate evidence, not six additional qualification cases. Its first admission was blocked below the unchanged resource floor with no dispatch; that result, the later owned-checkout recovery, the successful original probe, private recipe path corrections and the source reviewer's read-only regex correction all remain retained. None is represented as a failed candidate test.

Independent source/driver review: `5b0ffe42cd933efbfb77eb53f1fda4fc503e52c217ed0fa1dbf5d5c2e4ae6efa` (77 checks, 520 read bindings, no runtime). Independent original-output review: `baa67ddc8ed6e3baa25d34d07017f9a16fbfeabc1c0b83ce8808da929d00b2c0` (203 checks, 548 files, all ten command streams and six PNG bindings, four images viewed, no replay).

Canonical verification of 250 leaf bindings, both raw changed files, parent and branch is owner verification. Private custody is also owner/provider attribution: all 103 original records plus inventory (104 regular members) were byte-verified locally and the archive received a later successful save acknowledgement. Archive SHA-256: `6e4eafe08e61126855502a9ebcd94e03f74a5414032d476d6ff86ead0b784acc`. The original local UNSAVED seal remains intact. Full original records, images and reviews remain private; this directory contains only authored summaries.

## Limits

Browser acceptance used the actual Vite source renderer. The production dist built successfully but was not browser-executed. Authenticated compiler source at `eea0dc214206204fd8efaa25e9a5641b4c4b0043` establishes the Boolean class encoding; no Cherri compiler run or Apple runtime support is claimed. The focused cases cover strings and a missing class. They do not qualify malformed non-string values or general accessibility/RTL behavior. Existing NoInput and Header test files were bound without replay. Primary integration, native/SDK, CI and deployment acceptance remain separate.
