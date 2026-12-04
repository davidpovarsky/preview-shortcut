# External action metadata registry: explicit entries only

The external metadata registry now uses a null-prototype object at initialization
and after `clearActionMetadata()`. An action identifier is a data key, including
`__proto__` or `constructor`. Registering one identifier cannot make properties
of its metadata object appear as independently registered actions.

The implementation changes only `src/metadata.ts`. It preserves the public API,
identifier lowercasing, removal of the `is.workflow.actions.` prefix, last-write
replacement, metadata projection and existing built-in card precedence. It
does not add action metadata or change the compiler catalog.

## Reproduced behavior and correction

The original ordinary object inherited `constructor` and `__proto__`. The public
lookup could therefore report metadata for those identifiers before any entry
was registered, and again after clearing the registry. Assigning an explicit
`__proto__` entry through either supported registration form changed the
registry prototype. A nested property of that entry could then become a phantom
action profile: the real source renderer used its title for an action that had
never been registered.

The new registry retains explicitly supplied reserved keys as ordinary own
properties. Its empty state has no inherited registrations. This requires no
identifier blacklist and preserves the existing normalization and replacement
rules.

The separate built-in `actions[constructor]` lookup is outside this change.
`toString`, `valueOf` and `hasOwnProperty` already became absent lower-case keys
under the existing normalization; they are regression controls here, not newly
fixed failures. Explicit `constructor` registration is qualified through the
external metadata API, without claiming that the separate built-in renderer
lookup was repaired.

## Actual bounded qualification

One qualification used the original Vite-served source renderer and synthetic
fixtures on the original parent and the candidate. The same six distinct case
IDs produced these results:

| Case | Original | Candidate |
| --- | --- | --- |
| Fresh registry has no inherited reserved entries | FAIL | PASS |
| Tuple registration of `__proto__` does not register a nested profile | FAIL | PASS |
| Object registration of `__proto__` does not register a nested profile | FAIL | PASS |
| Clear restores an empty registry and reload replaces the old card | FAIL | PASS |
| Normalization, last-write replacement and built-in precedence | PASS | PASS |
| Inherited input-map properties are not registered | PASS | PASS |

All six candidate cases passed. These are six cases compared across two
revisions, not twelve independent cases. The original four failures remain in
their original receipts and streams. TypeScript checking, the production build
and shared-presentation export also exited successfully. The generated
presentation data and receipt were byte-identical to the existing shared files.

The original 230-file source map and candidate 231-file map stayed unchanged
throughout execution. The added file is the opt-in browser test. Every case
uses the original renderer, preserves the complete synthetic shortcut data,
catalog, metadata input and original UUIDs, and shows all three real actions,
including Nothing. Reload controls also verify that the previous DOM card is
detached. Both browser passes recorded zero page errors.

The normalization compatibility control produced identical PNG bytes on both
revisions. It shows original renderer cards for Text, the explicitly registered
Hebrew title and Nothing, with literal Unicode and markup-like text preserved.
This is one visual compatibility control; it is not full visual, accessibility,
Safari or native iOS acceptance.

Before execution, independent source review corrected one test expectation to
include the API's existing own `undefined` fields. The unexecuted draft remains
retained. The product code did not change for that correction, and no executed
failure was removed or relabeled.

## Publication and limits

Canonical implementation `e33f88f25a5656b18b2b74f3eef408236cc2468b` has the
exact qualified product and test bodies. Its complete 231-file tree, parent and
branch reference were read back. The original working-tree execution records
remain unchanged and retain their original parent identity. Independent source
and original-evidence reviews are recorded separately in the adjacent summary. The public change contains authored
source, the synthetic opt-in test and sanitized summaries only. Original
receipts, DOM observations, screenshots and review evidence are excluded from
public Git and retained separately. The owner verified all 36 original files
and the inventory in a 37-member private archive, then received a successful
durable-save receipt. No private provider identifier is included here.

No existing test suite was replayed. This qualification does not claim
screen-reader, Safari, native iOS, compiler, signing, deployment or full-project
acceptance. Source and original evidence identities are listed in
`qualification.json`.
