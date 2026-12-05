# Shared reference inventory — 2026-12-05

Implementation: `bae5b2aa4258c9c875c524d8e93a240b02135b74`.
Exact parent: `df1f3a34df7f136f8cc3e536f2b50e9aef5307e0`.

## Product behavior

Details and Variables now share one read-only inventory of declared references
and named-variable writes. The existing named-variable chips and disclosure
controls remain. The inventory adds action outputs, global/dynamic references,
Set/Add writes, Get uses, and references inside validated token strings,
dictionary fields, lists and nested parameter objects.

Each occurrence retains its original action index and escaped JSON Pointer path.
Its type and declared coercion/property/prompt are visible. If/Menu/Repeat
context comes from the existing canonical `layoutActions` result; invalid or
unclosed groups retain their diagnostics. This does not infer runtime variable
bindings, current values or output types.

Output references identify a producer only when exactly one original action has
the declared UUID. Legacy `UUID` aliases are supported; contradictory
`UUID`/`OutputUUID` values, duplicates and missing producers remain unresolved.
Unknown serialization envelopes and malformed token strings stay opaque and
link back to their unchanged action cards. Repeated references at distinct
paths remain distinct occurrences.

Native buttons navigate to the exact original action occurrence within their
own preview. They work with Enter, Space and Tab, close only their own overlay,
and never change the document fragment. Missing UUIDs or duplicate UUIDs do not
prevent navigation to an occurrence already identified by its source index.
Nested previews cannot consume another preview's control state.

## Actual verification

| Execution | Result |
|---|---|
| Original integrated parent, eight source-derived cases | 7 missing-feature failures and 1 preserved legacy-control PASS |
| Initial candidate | 8 PASS |
| Two added wire-compatibility controls before repair | 2 FAIL |
| UUID-alias/conflicting-identity and dynamic-property repair | 2 PASS |
| Narrow 390px dark presentation, wrapping and real Tab navigation | 1 PASS |
| Independent peer's nested-preview control regression before repair | 1 FAIL |
| Scoped nested-preview control repair | 1 PASS |

These are twelve distinct passing browser cases across four recorded executions,
not one final twelve-case replay. All browser executions used the real Vite
source renderer and Chromium. Inputs remained byte-identical within each
execution, the original document/catalog/action counts were checked, and
passing executions had no page errors. The final test source retains all twelve
cases and allows an explicit case-prefix selection for bounded follow-ups.

The first typecheck passed. A custom external `--outDir` build invocation failed
the existing TypeScript plugin's output-path contract; no product configuration
was weakened. Running the original `npm run build` subsequently passed.
The original shared-presentation exporter exposed a real import regression in
the new files: its loader supports the repository's `~/` aliases, not relative
extensionless runtime imports. Changing only those imports restored the
exporter. Both failures are preserved. The final source passed the original
TypeScript-plus-Vite build again after the peer's scoped navigation correction.

The independent source peer reviewed the inventory and its existing recognizers,
canonical layout, integrations and browser driver. Its one blocking finding,
nested-preview control scoping, was fixed and independently reread at exact
panel hash `f28b98194b1fc7ae86e0ba59b4d5827a222cf42ed3d6683c200b870e7381e307`.
No broad primary-suite or Apple test replay occurred.

[verification.json](verification.json) records source pins, original receipt
hashes, per-execution results and boundaries. Raw logs, screenshots and source
snapshots remain private.

## Integration boundaries

This branch extends the tested integrated source. Existing reference-navigation,
connections, variable-toggle, Details and opaque-value implementations are
preserved; their work was not reimplemented. Date/Between branches, original
primary integration ownership, the primary 193-case gate, compiler and native
editor are unchanged.

The complete final output inventory confirms that the original build creates
both `dist/main.mjs` and `dist/main.js`, and all declared import/main/module/type
paths exist. An earlier handoff incorrectly inferred a missing `main.mjs` from
the truncated end of the build log. That diagnosis is withdrawn; no source or
configuration repair is warranted on that evidence. The separate actual packed
package browser-consumer check below establishes its bounded acceptance.

No Apple/device execution, runtime source-value evaluation, signing, TestFlight
or project-wide acceptance is inferred from these renderer results.

## Actual packed-package consumer

The existing npm archive was extracted into a fresh consumer, which used the
original bare `preview-shortcut` and `preview-shortcut/css` package exports.
Its separate production Vite build and real Chromium execution passed three
bounded checks: original target identity, consumer imports/build, and rendered
CSS/Unicode/reference inventory plus Enter navigation to the exact source card.
The document and action count stayed unchanged; there were no page errors.
See [package-consumer.json](package-consumer.json) for the exact archive, target
hashes, original receipt hashes and runtime boundaries.

Two earlier attempts remain failures: npm timed out before acceptance; the
subsequent offline pack produced the archive and ran the original prepare build
despite `--ignore-scripts`, but its Vite log prefix broke the helper JSON parser.
The continuation consumed the same preserved archive without another product
build or packaging run. No package configuration changed. This proves the
recorded browser ESM consumer only, not CommonJS/SSR or a published release.
