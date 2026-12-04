# Literal coercion labels in Preview Shortcut

The renderer now reads coercion labels only from the content-type table's own entries. An unknown name such as `constructor`, `__proto__`, `toString`, `valueOf` or `hasOwnProperty` keeps its authored text instead of inheriting a JavaScript Object member. The existing 20 label mappings, modifier order, Unicode text, reference identity and opaque-value behavior are preserved.

The production change is confined to `getAggrandizements` in `src/value.ts`; `test/browser-coercion-labels.mjs` supplies nine focused browser cases. No action catalog, compiler output, variable decoder, renderer navigation, action count or Nothing behavior changed. The unusual names in the fixtures are synthetic unknown values, not additions to Apple's supported content classes.

## Published source

Source commit: `ff6bbf104e270f0b695a0bac9468f5616f37f03b`.

Tree: `71a1238eb2a275a67d84a938fbed6026cfb7a727`; parent: `22d358d3db23dbb8f6874bd7b3cedd71d77766cc`.

The owner read back the branch reference, parent, all 234 tree leaves, modes and file bytes. Exactly the two source/test paths differ from the parent. This canonical publication check is separate from the independent execution review; the qualification originally ran on the recorded working-tree overlay.

## Actual bounded qualification

The same nine Chromium cases produced **six label failures and three passing controls on the original source, then nine passes on the candidate**. The cases cover five inherited Object names, all 20 original mappings, literal unknown/empty/Unicode values, a UTF-16 token-string modifier chain, and malformed or unknown opaque envelopes. There are 31 saved render observations per lane, not 31 additional tests.

Every observation retains the three authored actions, including Nothing, exact input data, reference UUID and the original catalogs. The known-type control screenshots are byte-identical. Saved constructor images show the original JavaScript function text becoming the literal `constructor` label. These images are retained privately.

The successful browser-only continuation finished on 4 December 2026 at 15:29:42 UTC. Its receipt is `3d8a05d53eb192c524e83744ae769d9d92521058a095ae877c1e196c4109fa17`. All 233 baseline files, 234 candidate files and 34 bound inputs remain exact. An independent reviewer read the original command streams, all 62 observations, the same nine method identities and the saved images without running the code again.

## Retained first failure and continuation

The first qualification remains **FAIL**. The test harness used `window.preview`, which collided with the `<div id="preview">` element through Window named access. All nine baseline cases failed before making an observation; the candidate browser was not run. The first source review missed this harness defect, and the later correction review records that miss.

The test-only correction renamed exactly five references to the private instance. Reversing those five replacements reconstructs the complete original test; fixtures and assertions did not change. The later run executed only the baseline and candidate browser checks. TypeScript, the production build and shared-presentation export had already exited successfully on the same production source during the first attempt; their exact original streams and artifacts were reused, without another build. The first failed attempt is not added to the passing-case count.

A continuation admission also stopped before any test because free space was below the unchanged capacity requirement. Owners retired only their own proven closed generated outputs; a fresh admission then passed. The admission failure, source-review correction and all original receipts remain preserved.

## Evidence and limits

`qualification.json` gives exact identities, hashes, outcomes and review boundaries. The private original archive contains 73 records plus its inventory, 74 members total. Its SHA-256 is `e505674ed4e13803bab3e8043fd689b8bb5153781c62d1a31401aa721c7eaf28`; the owner verified every member and received a successful durable-save receipt. The independent output reviewer did not claim to verify that later storage or the remote source publication.

This is acceptance of the Vite-served renderer in Chromium. The production bundle compiled separately and was not browser-executed in this component. There is no claim of native iOS, Safari, screen-reader, complete RTL, reference-click navigation, combined-branch integration or deployment acceptance. Raw images, logs, archives and discovery data are excluded from the public change.
