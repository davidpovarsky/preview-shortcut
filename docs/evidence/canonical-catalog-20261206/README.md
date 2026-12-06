# Canonical catalog consumption in shared Preview

Implementation: `6e346d0ed72a9fe5539745eb75a6b0bb788c0745`, extending accepted PR36 `7e9046fd`.

The shared renderer accepts the original Cherri version-2 catalog through `actionMetadataFromCatalog` and `registerActionCatalog`. It uses the existing metadata-aware card, navigator, parameter explorer and reference paths. Specialized action renderers retain their original precedence.

## Actual qualification

- The exact retained 674-entry export has 558 normalized action identifiers. The adapter supplies 551 metadata entries and explicitly omits 86 conflicting fields. These are presentation counts, not new Apple runtime coverage.
- Eight new controls plus four directly affected original registry controls passed: 12 total, zero skipped. All original 49 test/fixture files are unchanged.
- The original TypeScript/Vite package producer passed. The 102-member package changes only the JavaScript bundles, exported declarations and README; CSS and package metadata remain exact.
- The unchanged prior package showed all seven Shortcuts action IDs as technical names in the causal browser case. The candidate passes six new browser cases with no page errors and all 389 source/package pins unchanged.
- The retained Shortcuts, Freeform and Preview.app workflows keep all 40 original actions and 33 producer links. Cards, Details, original parameter values and producer focus are checked, including narrow RTL presentation.
- Synthetic controls separately exercise canonical key labels, unknown fields, empty/false values, conflicting aliases, specialized precedence, literal markup/RTL and atomic refusal.

Every catalog entry is validated before a derived registry update. A replacement catalog removes stale entries; explicit host metadata remains an override. A title is used only if every alias agrees; a parameter label only if its declared names agree. The original identifier or wire key remains visible otherwise. No icon, color, Apple identifier or runtime value is inferred.

## Host adoption

Import `registerActionCatalog` from the qualified package, read the original current compiler catalog, then register it before the existing `ShortcutPreview` constructor. The main README includes the implementation example. No second action database or custom renderer is needed. Host adoption remains a separate root-owned product step.

## Boundaries and observed follow-up

These receipts establish shared static browser presentation, not Apple device execution or Inspector AX. The existing 47 native enum gates remain open. The inspected RTL screenshot shows that `AppIntentDescriptor` still occupies a large first row; its complete data remains visible. Compact treatment of canonically verified structural descriptors is a separate improvement.

`qualification.json` contains exact source, package, fixture and private raw-receipt hashes without publishing private host paths.
