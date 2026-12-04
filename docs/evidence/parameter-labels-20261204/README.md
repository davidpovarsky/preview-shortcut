# Use only declared catalog parameter labels

The generic card could display inherited JavaScript object members as parameter
labels. An absent catalog label for `constructor`, `toString`, `valueOf`,
`hasOwnProperty` or `__proto__` became a function description or `[object Object]`
instead of the original parameter key. This also occurred after reloading a
workflow with metadata that no longer declared the earlier labels.

`genericParameterEntries` now uses a catalog label only when it is an own
property of the supplied label map. Otherwise it keeps the original parameter
key. Explicit labels, nullish fallback, parameter order and values, existing
implementation-key filtering, and card-source precedence retain their original
behavior. This change does not alter the metadata registry or any action data.

## Source

- Original parent: `fb8224aaa2215f82edabf5f790f2044d20c5108b`.
- Implementation commit: `82616087039cf4946d695f05cee6053e60c411dd`.
- Implementation tree: `37af43b3716f38d6d9c6e1b5abbf0d30243ab521`.
- Product: `src/generic-card.ts`, SHA-256
  `49c4992b038a274927530a981b51e4446131190f583770c21fa326461497749a`.
- Authored test: `test/browser-parameter-labels.mjs`, SHA-256
  `a1919139e83046593888e7ef46a161ccb1645470129066f9d72306fd43ff870a`.

The qualification used the recorded working-tree overlay on the original
parent. The later published commit has exactly those qualified product and test
bodies; its identifier is not substituted into the original execution records.
All 231 source-tree leaves and both complete changed files were read back from
the published commit, including its sole parent and branch reference.

## Actual bounded qualification

One qualification ran on 2026-12-04 from 14:33:11.171083 to
14:33:25.561779 UTC. The original Vite-served renderer ran in Chromium
158.0.8127.0 with the same four fixed case identities against the parent and the
candidate. No decoder or renderer was replaced by a mock.

| Case | Original parent | Candidate |
| --- | --- | --- |
| Absent labels use original parameter keys | FAIL | PASS |
| Reload removes earlier explicit labels | FAIL | PASS |
| Explicit labels for special keys | PASS | PASS |
| No-metadata raw-key control | PASS | PASS |

The two original failures reached real rendering and retained their observed
wrong labels. Both controls were successful before and after the change.
The explicit-label control screenshot is byte-identical between the two runs.

The same qualification also completed TypeScript checking, the production
build, and the shared-presentation export successfully. Both exported metadata
files remained byte-identical. These commands compiled the production build;
the browser exercised the original source renderer, not the built distribution.

Every case checked the complete original workflow JSON, all three actions,
UUID-backed card identities, the true `3 actions` count, `Nothing`, all seven
parameter values, catalog and supplied metadata preservation, and empty
diagnostics. Reload also checked removal of the old label nodes. No page errors
were recorded. Full 230-file parent and 231-file candidate input maps remained
unchanged before and after execution. All ten command streams were retained.

## Test transport and evidence limits

Before execution, peer review found that the installed browser automation
serializer intentionally omits an own `__proto__` property when transporting an
object. The authored test therefore transports workflow and label JSON as text,
parses it inside the browser, and returns the complete observed JSON as text.
This verifies that the original own keys survive in both directions.

The explicit-label fixture uses plain Unicode labels. Literal HTML-like text
remains in parameter values and is checked as text. Rendering arbitrary markup
inside catalog labels is outside this change and is not claimed as qualified.
The original pre-review test and driver, both pre-execution corrections, and
the actual baseline failures remain in the private evidence packet. These
unexecuted revisions are not counted as additional test runs.

Screenshots show the synthetic cards and all seven parameter rows in the
selected viewport. Unicode and Hebrew literals were preserved; this does not
establish full RTL, accessibility or screen-reader acceptance. Safari, the
native app, Apple Shortcuts runtime, integration with other branches and
deployment were not exercised by this qualification. Existing completed suites
were not replayed.

The adjacent summary provides bounded hashes and outcomes. Original logs,
screenshots, browser observations and transport records are retained separately
and are not newly published by these two summary files.
