# Preserve literal action titles

Authored action titles were interpreted as HTML in two original title nodes. A metadata title such as `<b>Declared שלום é 😀</b>` lost its delimiters, and an unknown action identifier containing the same markup was altered when used as its fallback title. Entity spellings and tag-only titles could also disappear or change.

[Implementation `dc3e3b2199cc8d2c6ae7f3f99cb72973da452fae`](https://github.com/davidpovarsky/preview-shortcut/commit/dc3e3b2199cc8d2c6ae7f3f99cb72973da452fae) changes only the title assignments inside `renderActionHeader` and `renderHeader` from `innerHTML` to `textContent`. It keeps the existing nodes, title-presence conditions, icons, colors and rich header content. The general list/header HTML API remains unchanged. The other changed source file is the new focused browser regression.

## Actual bounded qualification

One comparison ran on 4 December 2026, 18:22:13–18:22:31 UTC. The same seven case identities ran against the original and corrected sources. The baseline retained four causal failures and three passing controls; the candidate passed all seven. Nine observations per lane give eighteen observations, not eighteen tests. The separate original intake had four observations: two title losses and two controls.

| Case identity | Original | Candidate | Observations per lane |
| --- | --- | --- | --- |
| `metadata-title-markup` | FAIL | PASS | 1 |
| `unknown-identifier-markup` | FAIL | PASS | 1 |
| `plain-title-control` | PASS | PASS | 1 |
| `empty-title-control` | PASS | PASS | 1 |
| `entity-and-tag-only-titles` | FAIL | PASS | 2 |
| `reload-removes-previous-title-elements` | FAIL | PASS | 2 |
| `rich-header-control` | PASS | PASS | 1 |

TypeScript checking, the production build and the shared presentation export each ran once and returned zero. The original browser lane returned one; the candidate returned zero. The browser used the Vite development renderer with pinned Chromium 158.0.8127.0. The production `dist` output was built separately and was not browser-executed. No earlier browser suite was replayed.

All 243 baseline and 244 candidate source inputs, plus 31 explicit bindings, matched before and after the comparison. Every candidate observation preserved the complete workflow and metadata JSON, all three actual cards including Nothing, the displayed count of three, action order and UUIDs. The paired known card bodies, values, rich references and icons stayed exact. Plain, empty and real rich Show controls retained full HTML and title geometry; the plain and rich control screenshot pairs were byte-identical. The generated presentation JSON and exporter receipt stayed byte-exact.

The constructor runs once per case, with additional observations using the original public `load` lifecycle. Reload keeps the host while replacing the inner root and detaching the previous title nodes. The rich Show control exercises the original specialized header with an ActionOutput chip; this proves preserved display and href bytes, not link activation.

## Source and evidence binding

The isolated implementation is a child of `c25ad726aa20284bc4a238b7d8d73906827828d6`. The original affected functions were also verified byte-identical in the inspected primary `d246922eba3bbc405e076e496e41ba9e2dc3748d` source. This delivery does not alter that integration worktree or its Input test driver.

The original receipts retain their actual c25 source commit and the candidate dirty overlay. Canonical publication happened afterward on the exact qualified bytes. Owner readback matched all 244 Git leaves, both changed bodies, parent and branch; all 28 prior refs were unchanged at that readback. This does not turn the component test into primary combined-source acceptance.

- Qualification receipt SHA-256: `e48f84a411608d6d521e6bf9e9f4ae068cebb5a5dca989301fb3999e8a26e7b5`.
- Independent source/driver peer: `bccf73d27ee1ee8c34ddf29005f6c786136d7c475378a5349f5b9ed4dffd68a9`.
- Independent original-output peer: `fe8a2a4ef2137bf1062c91243d4c6960d8cfc30a6a20c52b2c066a4f07c8afc4` (183 checks, 529 file reads; no replay).
- Owner canonical readback: `f196e0861b3f69bef4001bcc37d76dadb813abcefe94d2f4d6a88bced425fb97`.

The original commands, results, images, source bindings, ownership records and complete peer records remain private. The owner verified a 702,012-byte archive containing 65 records plus its inventory (66 regular members); a later provider acknowledgement confirms it was saved. Archive SHA-256: `5becd95da7d7302dbca3d10c4e702c9d27500b8368ed6f23bde3ee21ce6c099f`. The earlier local UNSAVED seal and the later successful save remain separate records. Public material consists of this authored explanation and its bounded JSON summary.

Preparation records preserve the initial private lockfile-path lookup correction and the reviewer's DOM tag-name case correction. Neither is represented as an extra runtime attempt. All qualification outputs remain unchanged.

## Limits

This qualifies the two title assignments and their stated controls in the isolated web renderer. It grants no Cherri compiler, Apple/native, simulator, Safari, full RTL, full accessibility, performance, signing, deployment, main-branch or combined-integration acceptance. Integration remains the primary owner's work and must use its own exact source binding.
