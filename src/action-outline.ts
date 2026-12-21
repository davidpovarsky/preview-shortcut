import type {ActionData} from "~/main";
import type {ReferenceInventory} from "~/reference-index";
import type {ActionPlacement} from "~/action-layout";
import {layoutActions} from "~/action-layout";
import {actions} from "~/actions";
import {metadataFor} from "~/metadata";
import {actionHeaderPresentation} from "~/presentation";
import {renderElement} from "~/element";
import {navigateOccurrence} from "~/reference-panel";

interface OutlineAction {
    index: number;
    title: string;
    identifier: string;
    outputName?: string;
    icon: string;
    placement: ActionPlacement;
    groups: number[];
    warnings: string[];
    end?: number;
    collapsible: boolean;
    searchable: string;
}
const normalize = (text: string) => text.normalize("NFC").toLocaleLowerCase();

/** Preserve the canonical sequence and group diagnostics; never repair markers. */
function outlineActions(workflow: readonly ActionData[], inventory: ReferenceInventory): OutlineAction[] {
    if (inventory.actions.length !== workflow.length || inventory.actions.some((action, index) => action.index !== index)) {
        throw new Error("Action outline inventory does not match its original sequence.");
    }
    const layout = layoutActions(workflow, actions);
    const entries = layout.placements.map(placement => {
        const index = placement.actionIndex;
        const action = workflow[index];
        const context = inventory.actions[index];
        const identifier = action.WFWorkflowActionIdentifier;
        const key = identifier.replace(/^is\.workflow\.actions\./, "");
        const definition = Object.prototype.hasOwnProperty.call(actions, key) ? actions[key] : metadataFor(identifier) ?? {};
        const output = (action.WFWorkflowActionParameters as Record<string, unknown> | undefined)?.CustomOutputName;
        const outputName = typeof output === "string" && output ? output : undefined;
        return {
            index, title: context.title, identifier, outputName,
            icon: actionHeaderPresentation(definition).icon,
            placement, groups: context.groups, warnings: context.warnings, collapsible: false,
            searchable: normalize(["Action " + (index + 1), context.title, identifier, outputName ?? "", ...context.warnings].join(" ")),
        } as OutlineAction;
    });
    // The existing layout owns identity and marker validity. Only its accepted
    // start/end roles can establish a foldable, bounded range.
    const open: number[] = [];
    const warningPrefix = [0];
    for (const entry of entries) {
        warningPrefix.push(warningPrefix[warningPrefix.length - 1] + entry.warnings.length);
        if (entry.placement.role === "start") {
            open[entry.placement.depth] = entry.index;
            open.length = entry.placement.depth + 1;
        } else if (entry.placement.role === "end") {
            const start = open[entry.placement.depth];
            if (start !== undefined) entries[start].end = entry.index;
            open.length = entry.placement.depth;
        }
    }
    for (const entry of entries) {
        if (entry.end !== undefined) {
            // A fold must not conceal an invalid marker in an otherwise
            // matched range. Unclosed groups never receive an end.
            entry.collapsible = warningPrefix[entry.end + 1] === warningPrefix[entry.index];
        }
    }
    return entries;
}

/** Read-only navigation of the original actions, scoped to one Details dialog. */
export function renderActionOutline(workflow: readonly ActionData[], inventory: ReferenceInventory, inspect?: (index: number) => void): HTMLElement {
    const entries = outlineActions(workflow, inventory);
    const root = renderElement("section", {className: "sp-action-outline", ariaLabel: "Actions and groups"});
    root.appendChild(renderElement("h3", {textContent: "Actions and groups"}));
    const search = renderElement("input", {
        type: "search", className: "sp-outline-search", ariaLabel: "Find actions",
        placeholder: "Name, identifier or output label", dir: "auto",
    }) as HTMLInputElement;
    const status = renderElement("p", {className: "sp-outline-status", role: "status", ariaLive: "polite", ariaAtomic: "true", dir: "auto"});
    const expand = renderElement("button", {type: "button", textContent: "Expand groups", className: "sp-outline-expand"}) as HTMLButtonElement;
    const collapse = renderElement("button", {type: "button", textContent: "Collapse groups", className: "sp-outline-collapse"}) as HTMLButtonElement;
    root.appendChild(renderElement("div", {className: "sp-outline-controls", role: "search"},
        renderElement("label", {className: "sp-outline-label"}, renderElement("span", {textContent: "Find actions"}), search),
        renderElement("div", {className: "sp-outline-group-controls"}, expand, collapse),
    ));
    root.appendChild(renderElement("p", {className: "sp-outline-help", dir: "auto",
        textContent: "Filter names, identifiers or output labels. Arrow keys move between actions; Enter opens the original card."}));
    root.appendChild(status);
    const list = renderElement("ol", {className: "sp-outline-list"});
    const collapsed = new Set<number>();
    const rowByIndex: HTMLElement[] = [];
    const sourceByIndex: HTMLButtonElement[] = [];
    const toggleByIndex = new Map<number, HTMLButtonElement>();
    const inspectByIndex = new Map<number, HTMLButtonElement>();
    for (const entry of entries) {
        const row = renderElement("li", {className: "sp-outline-row", value: entry.index + 1,
            "data-outline-index": String(entry.index), "data-outline-role": entry.placement.role,
            "data-outline-depth": String(entry.placement.depth)});
        // Bound indentation on narrow displays; original depth and named
        // parent context remain available in the model and accessible name.
        row.style.setProperty("--sp-outline-depth", String(Math.min(entry.placement.depth, 6)));
        const context = entry.groups.map(index => entries[index].title).join(" › ");
        const source = renderElement("button", {type: "button", className: "sp-outline-source",
            "data-outline-source": String(entry.index),
            ariaLabel: "Go to action " + (entry.index + 1) + ": " + entry.title + (context ? ". In " + context : ""),
            onclick: (event: MouseEvent) => navigateOccurrence(event, entry.index),
        },
            renderElement("span", {className: "sp-outline-number", textContent: String(entry.index + 1), ariaHidden: "true"}),
            renderElement("i", {className: "icon f7-icons sp-outline-icon", textContent: entry.icon, ariaHidden: "true"}),
            renderElement("span", {className: "sp-outline-names"},
                renderElement("bdi", {className: "sp-outline-title", textContent: entry.title}),
                ...(entry.outputName ? [renderElement("bdi", {className: "sp-outline-output", textContent: entry.outputName})] : []),
                renderElement("code", {className: "sp-outline-identifier", textContent: entry.identifier, dir: "ltr"}),
            ),
        ) as HTMLButtonElement;
        if (entry.placement.role === "start") {
            const toggle = renderElement("button", {type: "button", className: "sp-outline-toggle",
                "data-outline-toggle": String(entry.index), disabled: !entry.collapsible,
                ariaExpanded: "true", ariaLabel: "Collapse group at action " + (entry.index + 1) + ": " + entry.title,
                title: entry.collapsible ? "Collapse group" : "Group needs review; all actions remain visible",
                textContent: "▾",
                onclick: () => {
                    if (!entry.collapsible || search.value.trim()) return;
                    if (collapsed.has(entry.index)) collapsed.delete(entry.index);
                    else collapsed.add(entry.index);
                    refresh();
                },
            }) as HTMLButtonElement;
            toggleByIndex.set(entry.index, toggle);
            row.appendChild(toggle);
        } else {
            row.appendChild(renderElement("span", {className: "sp-outline-toggle-space", ariaHidden: "true"}));
        }
        row.appendChild(source);
        if (inspect) {
            const parameters = renderElement("button", {type: "button", className: "sp-outline-inspect",
                "data-outline-inspect": String(entry.index), textContent: "Parameters", ariaPressed: "false",
                ariaLabel: "Inspect parameters of action " + (entry.index + 1) + ": " + entry.title,
                onclick: () => {
                    for (const [index, button] of inspectByIndex) button.setAttribute("aria-pressed", String(index === entry.index));
                    inspect(entry.index);
                },
            }) as HTMLButtonElement;
            inspectByIndex.set(entry.index, parameters);
            row.appendChild(parameters);
        }
        if (entry.warnings.length) {
            row.appendChild(renderElement("div", {className: "sp-outline-warning", role: "note", dir: "auto",
                textContent: "Needs review: " + entry.warnings.join(" ")}));
        }
        rowByIndex.push(row);
        sourceByIndex.push(source);
        list.appendChild(row);
    }
    root.appendChild(list);

    function refresh() {
        const query = normalize(search.value.trim());
        const terms = query.split(/\s+/).filter(Boolean);
        const matches = new Set(entries.filter(entry => terms.every(term => entry.searchable.includes(term))).map(entry => entry.index));
        const filtered = new Set<number>();
        if (query) {
            const includeContext = (entry: OutlineAction) => {
                filtered.add(entry.index);
                for (const parent of entry.groups) {
                    filtered.add(parent);
                    const end = entries[parent].end;
                    if (end !== undefined) filtered.add(end);
                }
                if (entry.end !== undefined) filtered.add(entry.end);
            };
            for (const index of matches) includeContext(entries[index]);
            // A filter must not make a malformed enclosing group appear valid.
            // Keep its diagnostic occurrences and their canonical context.
            for (const entry of entries) {
                if (entry.warnings.length && entry.groups.some(index => filtered.has(index))) includeContext(entry);
            }
        }
        for (const entry of entries) {
            const visible = query ? filtered.has(entry.index) : !entry.groups.some(index => collapsed.has(index));
            const row = rowByIndex[entry.index];
            row.hidden = !visible;
            row.dataset.outlineMatch = String(Boolean(query) && matches.has(entry.index));
            row.classList.toggle("sp-outline-context-only", Boolean(query) && visible && !matches.has(entry.index));
            const toggle = toggleByIndex.get(entry.index);
            if (toggle) {
                const expanded = Boolean(query) || !collapsed.has(entry.index);
                toggle.disabled = !entry.collapsible || Boolean(query);
                toggle.setAttribute("aria-expanded", String(expanded));
                toggle.setAttribute("aria-label", (expanded ? "Collapse" : "Expand") + " group at action " + (entry.index + 1) + ": " + entry.title);
                toggle.textContent = expanded ? "▾" : "▸";
                toggle.title = !entry.collapsible ? "Group needs review; all actions remain visible" :
                    query ? "Clear the search to collapse groups" : expanded ? "Collapse group" : "Expand group";
            }
        }
        const foldable = entries.filter(entry => entry.collapsible).length;
        expand.disabled = Boolean(query) || !collapsed.size;
        collapse.disabled = Boolean(query) || !foldable;
        status.textContent = query ?
            matches.size + " matching action" + (matches.size === 1 ? "" : "s") + " of " + entries.length + "; " + (filtered.size - matches.size) + " context actions." :
            entries.length + " action" + (entries.length === 1 ? "" : "s") + "; " + entries.filter(entry => entry.placement.role === "start").length + " groups.";
    }
    search.oninput = refresh;
    search.onkeydown = event => {
        if (event.key === "Escape" && search.value) {
            event.preventDefault();
            event.stopPropagation();
            search.value = "";
            refresh();
        }
    };
    expand.onclick = () => {collapsed.clear(); refresh();};
    collapse.onclick = () => {for (const entry of entries) if (entry.collapsible) collapsed.add(entry.index); refresh();};
    list.onkeydown = event => {
        if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
        const target = event.target;
        if (!(target instanceof HTMLElement) || target.closest(".sp-action-outline") !== root) return;
        const row = target.closest<HTMLElement>("[data-outline-index]");
        if (!row) return;
        const visible = entries.filter(entry => !rowByIndex[entry.index].hidden).map(entry => entry.index);
        const position = visible.indexOf(Number(row.dataset.outlineIndex));
        if (position < 0) return;
        const next = event.key === "Home" ? 0 : event.key === "End" ? visible.length - 1 :
            Math.max(0, Math.min(visible.length - 1, position + (event.key === "ArrowDown" ? 1 : -1)));
        event.preventDefault();
        sourceByIndex[visible[next]].focus();
    };
    refresh();
    return root;
}
