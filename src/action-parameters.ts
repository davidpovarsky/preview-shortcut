import type {ActionData} from "~/main";
import type {ReferenceInventory} from "~/reference-index";
import {actions} from "~/actions";
import {metadataFor} from "~/metadata";
import {renderElement} from "~/element";
import {navigateOccurrence, renderReferenceInventory} from "~/reference-panel";

const PAGE_SIZE = 100;
const FIELD_LIMIT = 2000;
const DEPTH_LIMIT = 32;
const TEXT_PAGE = 4096;
const TEXT_LIMIT = 65536;
const BYTE_PAGE = 64;
const BYTE_LIMIT = 4096;
const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);
const pointer = (path: string, key: string) => path + "/" + key.replace(/~/g, "~0").replace(/\//g, "~1");
const note = (text: string) => renderElement("p", {className: "sp-parameter-note", role: "note", dir: "auto", textContent: text});
const text = (tag: string, className: string, value: string, dir = "auto") =>
    renderElement(tag, {className, textContent: value, dir});

interface Slot {key: string; value?: unknown; absent?: boolean; accessor?: boolean}
interface Collection {count: number; kind: string; slot: (index: number) => Slot}
interface Budget {fields: number}

function slot(object: object, key: string): Slot {
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    if (!descriptor) return {key, absent: true};
    return own(descriptor, "value") ? {key, value: descriptor.value} : {key, accessor: true};
}
function collection(value: object): Collection {
    const keys = Object.keys(value);
    if (!Array.isArray(value)) return {count: keys.length, kind: "Object", slot: index => slot(value, keys[index])};
    const extra = keys.filter(key => !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length);
    return {count: value.length + extra.length, kind: "List",
        slot: index => slot(value, index < value.length ? String(index) : extra[index - value.length])};
}
function byteView(value: object): Uint8Array | undefined {
    try {
        if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
        // The native getter recognizes cross-realm ArrayBuffers without treating
        // arbitrary objects with byteLength fields as binary values.
        const length = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength")!.get!.call(value);
        return new Uint8Array(value as ArrayBuffer, 0, length);
    } catch {return undefined;}
}
function dateValue(value: object): number | undefined {
    try {return Date.prototype.getTime.call(value);}
    catch {return undefined;}
}
function safeTextEnd(value: string, end: number) {
    // A displayed prefix must not split a UTF-16 surrogate pair.
    if (end > 0 && end < value.length && value.charCodeAt(end - 1) >= 0xD800 &&
        value.charCodeAt(end - 1) <= 0xDBFF && value.charCodeAt(end) >= 0xDC00 &&
        value.charCodeAt(end) <= 0xDFFF) return end - 1;
    return end;
}
function renderTextValue(node: HTMLElement, value: string) {
    const output = text("pre", "sp-parameter-value", "");
    const status = text("p", "sp-parameter-note", "");
    const more = renderElement("button", {type: "button", className: "sp-parameter-value-more", textContent: "Show more text"}) as HTMLButtonElement;
    const limit = safeTextEnd(value, Math.min(TEXT_LIMIT, value.length));
    let end = safeTextEnd(value, Math.min(TEXT_PAGE, limit));
    const refresh = () => {
        output.textContent = JSON.stringify(value.slice(0, end));
        status.textContent = end + " of " + value.length + " UTF-16 code units displayed." +
            (end >= limit && end < value.length ? " Display limit reached; remaining text is not displayed." : "");
        more.disabled = end >= limit;
        more.hidden = end === value.length;
    };
    more.onclick = () => {end = safeTextEnd(value, Math.min(end + TEXT_PAGE, limit)); refresh();};
    node.appendChild(output);
    if (value.length > TEXT_PAGE) node.append(status, more);
    refresh();
}
function renderBytes(node: HTMLElement, bytes: Uint8Array) {
    const output = text("pre", "sp-parameter-value", "", "ltr");
    const status = text("p", "sp-parameter-note", "");
    const more = renderElement("button", {type: "button", className: "sp-parameter-value-more", textContent: "Show more bytes"}) as HTMLButtonElement;
    const limit = Math.min(BYTE_LIMIT, bytes.length);
    let end = Math.min(BYTE_PAGE, limit);
    const refresh = () => {
        output.textContent = Array.from(bytes.subarray(0, end), byte => byte.toString(16).padStart(2, "0")).join(" ") || "(empty binary data)";
        status.textContent = end + " of " + bytes.length + " bytes displayed." +
            (end >= limit && end < bytes.length ? " Display limit reached; remaining bytes are not displayed." : "");
        more.disabled = end >= limit;
        more.hidden = end === bytes.length;
    };
    more.onclick = () => {end = Math.min(end + BYTE_PAGE, limit); refresh();};
    node.append(output, status);
    if (bytes.length > BYTE_PAGE) node.appendChild(more);
    refresh();
}
function fieldLabel(labels: Record<string, string> | undefined, key: string) {
    const declared = labels && Object.getOwnPropertyDescriptor(labels, key);
    return declared && own(declared, "value") && typeof declared.value === "string" ? declared.value : key;
}

/** Show stored fields, not inferred runtime values or reconstructed source. */
function renderFields(
    value: object, path: string, depth: number, ancestors: Map<object, string>, budget: Budget,
    labels?: Record<string, string>, root = false,
): HTMLElement {
    const list = renderElement("ul", {className: root ? "sp-parameter-fields" : "sp-parameter-children"});
    let fields: Collection;
    try {fields = collection(value);}
    catch {
        list.appendChild(renderElement("li", {}, note("Stored fields could not be inspected. No value was evaluated or replaced.")));
        return list;
    }
    const status = text("li", "sp-parameter-collection-count", "");
    const more = renderElement("button", {type: "button", className: "sp-parameter-more", textContent: "Show more fields"}) as HTMLButtonElement;
    const moreRow = renderElement("li", {className: "sp-parameter-more-row"}, more);
    let next = 0;
    const appendPage = () => {
        const end = Math.min(fields.count, next + PAGE_SIZE);
        while (next < end && budget.fields < FIELD_LIMIT) {
            let child: Slot;
            try {child = fields.slot(next);}
            catch {
                list.insertBefore(renderElement("li", {}, note("A stored field could not be inspected at position " + next + ".")), status);
                next++;
                continue;
            }
            const childPath = pointer(path, child.key);
            list.insertBefore(renderField(child, fieldLabel(labels, child.key), childPath, depth, ancestors, budget), status);
            next++;
        }
        const bounded = next < fields.count && budget.fields >= FIELD_LIMIT;
        status.textContent = next + " of " + fields.count + " stored " + (fields.kind === "List" ? "items" : "fields") + " displayed." +
            (bounded ? " Display limit of 2,000 fields reached; remaining stored data is not displayed." : "");
        more.disabled = bounded;
        moreRow.hidden = next === fields.count;
        more.textContent = "Show next " + Math.min(PAGE_SIZE, fields.count - next) + " fields";
    };
    list.append(status, moreRow);
    more.onclick = appendPage;
    appendPage();
    return list;
}
function renderField(
    field: Slot, label: string, path: string, depth: number, ancestors: Map<object, string>, budget: Budget,
): HTMLElement {
    budget.fields++;
    const node = renderElement("li", {className: "sp-parameter-node", "data-parameter-path": path});
    const header = renderElement("div", {className: "sp-parameter-row"},
        text("bdi", "sp-parameter-key", label),
        text("span", "sp-parameter-type", ""),
        text("code", "sp-parameter-path", path, "ltr"),
    );
    if (label !== field.key) header.appendChild(text("code", "sp-parameter-original-key", field.key, "auto"));
    const kind = (value: string) => {
        header.querySelector(".sp-parameter-type")!.textContent = value;
        node.dataset.parameterType = value;
    };
    const scalar = (type: string, display: string) => {
        kind(type); node.append(header, text("pre", "sp-parameter-value", display)); return node;
    };
    if (field.absent) return scalar("Missing item", "(sparse list position; no stored value)");
    if (field.accessor) return scalar("Accessor", "(not evaluated)");
    const value = field.value;
    if (value === null) return scalar("Null", "null");
    if (typeof value === "string") {kind("Text"); node.appendChild(header); renderTextValue(node, value); return node;}
    if (typeof value === "number") return scalar("Number", Object.is(value, -0) ? "-0" : String(value));
    if (typeof value === "boolean") return scalar("Boolean", String(value));
    if (typeof value === "undefined") return scalar("Undefined (in-memory)", "undefined");
    if (typeof value === "bigint") return scalar("BigInt (in-memory)", value.toString() + "n");
    if (typeof value === "symbol") return scalar("Symbol (in-memory)", String(value));
    if (typeof value === "function") return scalar("Function", "(not evaluated)");
    if (typeof value !== "object") return scalar("Unrecognized value", "(not evaluated)");

    const bytes = byteView(value);
    if (bytes) {kind("Binary data"); node.appendChild(header); renderBytes(node, bytes); return node;}
    const date = dateValue(value);
    if (date !== undefined) return scalar("Date", Number.isNaN(date) ? "Invalid Date" : new Date(date).toISOString());
    const previous = ancestors.get(value);
    if (previous !== undefined) return scalar("Cycle", "Cycle to " + previous + "; repeated data is not expanded.");

    let fields: Collection;
    try {fields = collection(value);}
    catch {kind("Uninspected object"); node.append(header, note("Stored fields could not be inspected.")); return node;}
    const marker = Object.getOwnPropertyDescriptor(value, "WFSerializationType");
    const serialization = marker && own(marker, "value") && typeof marker.value === "string" ? marker.value : undefined;
    kind(fields.kind + (serialization ? " · Serialized: " + serialization : ""));
    header.appendChild(text("span", "sp-parameter-size", fields.count + (fields.kind === "List" ? " items" : " fields")));
    if (!fields.count) {node.appendChild(header); return node;}
    if (depth >= DEPTH_LIMIT) {
        node.append(header, note("Display depth limit of 32 levels reached; nested stored data is not displayed."));
        return node;
    }
    const details = renderElement("details", {}, renderElement("summary", {}, header)) as HTMLDetailsElement;
    let loaded = false;
    details.ontoggle = () => {
        if (!details.open || loaded) return;
        loaded = true;
        const nextAncestors = new Map(ancestors); nextAncestors.set(value, path);
        details.appendChild(renderFields(value, path, depth + 1, nextAncestors, budget));
    };
    node.appendChild(details);
    return node;
}

export interface ActionParametersPanel {element: HTMLElement; select: (index: number) => void}

export function renderActionParameters(
    workflow: readonly ActionData[], inventory: ReferenceInventory, contentTypes: Record<string, string>,
): ActionParametersPanel {
    if (inventory.actions.length !== workflow.length || inventory.actions.some((action, index) => action.index !== index)) {
        throw new Error("Action parameters inventory does not match its original sequence.");
    }
    const element = renderElement("section", {className: "sp-action-parameters", ariaLabel: "Action parameters"});
    element.appendChild(text("h3", "", "Action parameters"));
    const status = renderElement("p", {className: "sp-parameter-status", role: "status", ariaLive: "polite", ariaAtomic: "true", dir: "auto",
        textContent: workflow.length ? "Choose Parameters beside an action to inspect its original stored fields." : "No actions to inspect."});
    const contents = renderElement("div", {className: "sp-parameter-selection"});
    element.append(status, contents);
    const views = new Map<number, {element: HTMLElement; heading: HTMLElement}>();

    const select = (index: number) => {
        if (!Number.isSafeInteger(index) || index < 0 || index >= workflow.length) return;
        let view = views.get(index);
        if (!view) {
            const action = workflow[index];
            const context = inventory.actions[index];
            const identifier = action.WFWorkflowActionIdentifier;
            const key = identifier.replace(/^is\.workflow\.actions\./, "");
            const definition = own(actions, key) ? actions[key] : metadataFor(identifier) ?? {};
            const heading = renderElement("h4", {className: "sp-parameter-heading", tabIndex: -1, dir: "auto",
                textContent: "Action " + (index + 1) + ": " + context.title});
            const body = renderElement("div", {className: "sp-parameter-action"}, heading,
                text("code", "sp-parameter-identifier", identifier, "ltr"),
                note("Read-only original fields. Types describe stored values and declared reference metadata, not runtime results."),
            );
            const back = renderElement("button", {type: "button", className: "sp-parameter-back", textContent: "Back to action list"});
            back.onclick = () => {
                const root = element.closest(".sp-container");
                if (!root?.isConnected) return;
                const outline = [...root.querySelectorAll<HTMLElement>(".sp-action-outline")].find(candidate =>
                    candidate.closest(".sp-container") === root && candidate.closest(".sp-modal") === element.closest(".sp-modal"));
                if (!outline) return;
                const button = [...outline.querySelectorAll<HTMLElement>("[data-outline-inspect]")].find(candidate =>
                    candidate.dataset.outlineInspect === String(index) && !candidate.closest<HTMLElement>("[data-outline-index]")?.hidden);
                const target = button ?? outline.querySelector<HTMLElement>(".sp-outline-search");
                target?.focus({preventScroll: true}); target?.scrollIntoView({block: "nearest", inline: "nearest"});
            };
            body.appendChild(renderElement("div", {className: "sp-parameter-controls"}, back,
                renderElement("button", {type: "button", className: "sp-parameter-go", textContent: "Go to original action",
                    onclick: (event: MouseEvent) => navigateOccurrence(event, index)})));
            if (context.groups.length) body.appendChild(text("p", "sp-parameter-context", "In " +
                context.groups.map(parent => "Action " + (parent + 1) + ": " + inventory.actions[parent].title).join(" › ")));
            if (context.warnings.length) body.appendChild(note("Group needs review: " + context.warnings.join(" ")));
            const path = "/WFWorkflowActions/" + index + "/WFWorkflowActionParameters";
            const parameters = Object.getOwnPropertyDescriptor(action, "WFWorkflowActionParameters");
            if (!parameters) body.appendChild(note("No WFWorkflowActionParameters field is stored."));
            else if (!own(parameters, "value")) body.appendChild(note("WFWorkflowActionParameters is an accessor and was not evaluated."));
            else {
                const value: unknown = parameters.value;
                const budget = {fields: 0};
                if (value !== null && typeof value === "object" && !Array.isArray(value) && !byteView(value) && dateValue(value) === undefined) {
                    body.appendChild(renderFields(value, path, 0, new Map([[value, path]]), budget, definition.params, true));
                } else body.appendChild(renderElement("ul", {className: "sp-parameter-fields"},
                    renderField({key: "WFWorkflowActionParameters", value}, "Parameters", path, 0, new Map(), budget)));
            }
            body.appendChild(note("Collections expand on demand, 100 fields at a time. Each action displays at most 2,000 fields and 32 levels; long text and binary values have explicit display limits. Original data is unchanged."));
            // Reuse the existing canonical recognition, paths and ambiguity.
            // This filter changes only which action's occurrences are displayed.
            const localInventory: ReferenceInventory = {actions: inventory.actions,
                entries: inventory.entries.map(entry => ({...entry, occurrences: entry.occurrences.filter(occurrence => occurrence.actionIndex === index)}))
                    .filter(entry => entry.occurrences.length > 0),
                uninspected: inventory.uninspected.filter(item => item.actionIndex === index)};
            body.appendChild(renderReferenceInventory(localInventory, contentTypes));
            view = {element: body, heading}; views.set(index, view);
        }
        contents.replaceChildren(view.element);
        element.dataset.selectedActionIndex = String(index);
        status.textContent = "Inspecting action " + (index + 1) + " of " + workflow.length + ".";
        view.heading.focus({preventScroll: true});
        view.heading.scrollIntoView({block: "nearest", inline: "nearest"});
    };
    return {element, select};
}
