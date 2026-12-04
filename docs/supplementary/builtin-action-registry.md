# Built-in action registry: preserve unknown action cards

## Behavior

Unknown action identifiers that happen to match inherited JavaScript property names can acquire an unrelated object or function as their supposed built-in definition. The affected cards then lose their original fallback heading or the explicitly supplied external title and parameter label.

The built-in registry now copies the original, contextually typed `ActionDefinitions` literal into an object with no prototype. Its 74 own definitions, insertion order, imports, values and functions remain unchanged. Existing known definitions keep their precedence. No action identifier or Apple metadata is added.

The implementation is limited to `src/actions.ts`. The additional browser regression file uses synthetic identifiers and fixtures. It checks inherited names, prefix normalization, explicit metadata, producer references, public reload, ordinary unknown actions and the existing Text definition. It also verifies the complete input document, original UUIDs, the real card count and the visible Nothing action.

## Source

- Parent: `22d358d3db23dbb8f6874bd7b3cedd71d77766cc`.
- Implementation: `5ed693bfef336b74eca609bc797c4db91c632609`.
- Implementation tree: `196a59411b2a1afb240fbf7b597f57bb0cb0fd7e`.
- The complete 234-file tree, both raw changed files, sole parent and branch reference were read back and matched the prepared source.

The parent is the separate external metadata registry change. This change protects the original built-in definitions table.

## Actual qualification

| Original execution | Previous source | Candidate source |
| --- | --- | --- |
| Initial eight-case browser run | Six failures and two passing controls | Six passes and two new harness failures |
| Targeted continuation of the two affected cases | Two causal failures | Two passes |

The initial candidate's two failures came from the new harness constructing Framework7 twice on one page. The second constructor failed before a fresh observation. The original source review did not catch this harness limitation. That original failed execution is retained, and its later observations are not credited.

Only the harness was corrected: each case's first observation constructs the original preview, and subsequent observations use its existing public `load` method. All eight case bodies, fixtures and assertions remained unchanged. A validated optional case filter selects the two affected cases. Product code did not change.

The final result is **eight distinct cases passed, composed from the six valid initial passes and the two targeted passes**. There was no fresh all-eight passing run. The initial source checks—TypeScript, build and shared metadata export—each exited zero and were reused after verifying their unchanged inputs. They were not repeated, and the six successful browser cases were not rerun.

The targeted continuation preserved every one of its 233 baseline and 234 candidate source files, all 43 additional bound inputs, the driver and the manifest. The independent execution review checked the original transcripts, four browser receipts, stored observations, source maps and four original image files. No browser or test was rerun for the review.

One earlier capacity admission declined to start because the fixed available-space threshold was not met. It remains recorded as NOT_RUN. Reclaiming reproducible outputs and inactive, fully recoverable worktree copies made room; the threshold was not lowered.

## Observed result and boundaries

The original explicit-metadata screenshot has a blank middle-card header and a raw parameter key. The candidate displays the supplied title, including its Hebrew text, and the declared parameter label. Both retain all three cards, the original value and Nothing. The known Text control image is byte-identical across the initial baseline and candidate.

The fixtures use synthetic unknown identifiers; they do not establish that these are real Apple actions. Browser observations reported no uncaught page errors. This qualification covers the source-based Chromium harness and successful build/export checks. It does not claim a browser run of the generated distribution, Safari acceptance, complete RTL or accessibility qualification, native SwiftUI or Apple Shortcuts acceptance, compiler integration, deployment or TestFlight delivery. Compiler behavior, source editing, generated action count and Nothing semantics are unchanged.

Raw operational receipts, logs, screenshots, host information and execution manifests are retained separately. This document and its companion JSON are authored summaries.
