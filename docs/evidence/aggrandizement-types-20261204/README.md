# Preserve malformed variable modifier Types

The Preview decoder now requires a modifier's `Type` to be a primitive string before it can use the existing presentation whitelist. A malformed object or array therefore remains part of the complete raw value instead of crashing rendering or silently losing its modifier.

Implementation commit: `37a7b1da1f30a06fd9c1acb00288ccce0cc8c4bf`, on base `4c819dff0151dcf3067d06b64d1e1a14c528e21f`. The production change consists of two lines in `src/token-string.ts`: a string-type guard and lookup by the validated string. The existing accepted modifier fields, coercion/property/dictionary families, reference validation and UTF-16 range checks are unchanged. The second source file is the focused browser regression test.

## Observed problem and actual qualification

The original renderer was first observed on eight synthetic inputs. Two object-Type inputs threw while converting the Type to a string and rendered no action cards. Two array-Type inputs were incorrectly accepted as supported modifiers, then lost their modifier text. Four known/raw controls retained their existing behavior. The original observation and all source hashes are preserved.

One subsequent qualification ran the same eight test identities against the original source and the candidate. The original retained **four failures and four passing controls**. The candidate passed **all eight**, with no skipped case. Each lane contains fifteen observations, including direct, legacy, variable-wrapper and token routes. These are eight distinct tests, not sixteen tests or thirty tests.

| Check | Original | Candidate |
| --- | --- | --- |
| Known coercion across direct, legacy and variable wrappers | PASS | PASS |
| Object Type in direct reference | FAIL | PASS |
| Object Type in UTF-16 token | FAIL | PASS |
| Array Type in direct reference | FAIL | PASS |
| Array Type in UTF-16 token | FAIL | PASS |
| Null, false, numeric, empty and absent Type controls | PASS | PASS |
| Unknown string Type in token | PASS | PASS |
| Known property, dictionary and coercion modifier chain | PASS | PASS |

The actual renderer's public `load` path preserves the complete source JSON, all three action cards when rendering succeeds, UUIDs, the real action count, the original catalog, and the fixture's Nothing card. The candidate's raw fallback retains the complete original wrapper and malformed Type. Known rich references and UTF-16 token boundaries remain covered by the passing controls. The known-control screenshots are byte-identical between the lanes; the malformed-object screenshots independently show the original empty rendering and the candidate's complete raw value.

TypeScript checking, the production build and shared-presentation export each exited zero. Browser qualification used the actual Vite source runtime in Chromium; the production bundle was built separately. No older browser suite was replayed.

## Evidence and review

Qualification receipt SHA-256: `5f074dd2cc91aa7922a6dee56b634216d21ff947779a3b8fe8b1f57544d1511f`.

Independent source/driver review: `e69516e7d8bfc3b53e9297fffbb55a72d4af30113879d0c028564eddd798a218`. Independent original-output review: `ecda0fed876969796400a5efc1ad87f2d26f301b4e3c81ebde3e8b628eac7027`. The latter read the original streams, all source maps, fifteen observations in each lane, and the saved images without replaying the tests.

The original 236-file baseline and 237-file candidate maps and all 23 bound inputs remained exact before and after qualification. The owner separately read back all 237 canonical Git blobs, the two changed bodies, the parent and branch ref. That publication verification is separate from the independent execution review.

Before execution, source review found a competing outer timeout that could lose an inner command's evidence. The unexecuted wrapper is retained. The corrected wrapper drains the original driver; that driver remains responsible for its existing per-command timeout and process cleanup. Product code, test assertions and the inner qualification driver were unchanged by this correction. The earlier resource refusal dispatched no browser work. A later independent readback helper's first-observation assumption was corrected without changing any original result.

Raw observations, logs, screenshots, ownership records, preimages and full reviews are preserved in separate private custody. The owner verified all 60 originals plus the inventory in a 61-member archive, and the storage provider confirmed the save. This public addition contains only authored source and these written summaries.

## Limits

The malformed inputs are synthetic JSON and do not assert new Apple wire formats or a complete universe of invalid values. The component does not change compiler output, metadata catalogs, source editing, action semantics or Nothing behavior. This evidence grants no Apple Shortcuts runtime, native SwiftUI, Safari, full RTL/accessibility, deployment or combined-branch integration acceptance. The original baseline failures remain failures.
