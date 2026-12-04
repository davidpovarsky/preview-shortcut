# Reference navigation in independent previews

A reference uses a workflow UUID. Two independent preview instances can legitimately contain the same UUID. The original document-wide fragment selected the first matching card, which could scroll a different preview and leave the intended producer out of view.

The change in `src/value.ts` handles ordinary pointer and keyboard activation inside the originating `.sp-container`. It compares literal card IDs and requires exactly one card owned by that container. A valid target receives native DOM focus and scrolls into view. A missing or ambiguous producer has no document-wide fallback. Existing link hrefs, names, icons, modifiers and workflow values remain unchanged. Modified link gestures retain their previous browser behavior and are outside this qualification.

## Actual bounded qualification

One source-renderer qualification ran on 4 December 2026, 13:11:28–13:11:48 UTC. TypeScript checking, the production build and shared presentation export succeeded. The unchanged canonical baseline had seven behavior failures and one passing control. The candidate passed the same eight distinct cases, with no page errors or skips:

- A token reference preserves Unicode text and modifiers.
- Pointer activation selects the producer in the correct preview.
- Tab and Enter select the producer in the correct preview.
- Shortcut Input navigation remains within its preview.
- A missing producer never falls back to another preview.
- Duplicate producer IDs preserve all cards and prevent ambiguous navigation.
- Reloaded content uses the current producer.
- Non-target variables and opaque values remain unchanged.

The complete 224-file baseline and 225-file candidate input maps were unchanged before and after execution. The fixtures retain their complete workflow JSON, UUIDs, action order, real action counts, Nothing actions, raw fields, diagnostics and reference HTML. The initial screenshots are byte identical. An independently reviewed actual pointer observation shows the intended producer focused and visible in preview B while preview A retains its prior scroll position.

The browser was pinned Chromium 158.0.8127.0 serving the original renderer through Vite. The production build was checked separately; the built distribution was not executed. These results do not establish Safari, assistive-technology, native application, device, integrated product or deployment acceptance.

## Source and original evidence

The implementation is canonical commit `606032f7c3ff19163defa4b4f3b9eca93e0c30b8`, parent `f82a725d652297e27801b85bdf1780ca92d9005a`. All 225 published tree entries and both changed file bodies were read back and matched the qualified source. Independent source/driver and execution reviews are identified by hashes in `qualification.json`.

The owner/coordinator reports durable custody of an archive containing 44 original files and one inventory. The archive bytes, inventory hash and original execution receipt are recorded in `qualification.json`. Raw browser observations, images, logs, workflow outputs and coordination records are excluded from these public summaries. The source review corrected two driver omissions before execution; the original draft is retained in that private evidence. No accepted test case was replayed to create this qualification.
