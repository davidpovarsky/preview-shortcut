import {renderElement} from "~/element";
import {referenceTypeLabel} from "~/reference-index";
import type {ReferenceInventory, ReferenceOccurrence} from "~/reference-index";

export function navigateOccurrence(event: MouseEvent, actionIndex: number) {
    const trigger = event.currentTarget;
    if (!(trigger instanceof HTMLElement)) return;
    const root = trigger.closest<HTMLElement>(".sp-container");
    if (!root?.isConnected) return;
    const candidates = [...root.querySelectorAll<HTMLElement>(".card[data-action-index]")].filter(card =>
        card.closest(".sp-container") === root && card.dataset.actionIndex === String(actionIndex));
    if (candidates.length !== 1) return;
    const dialog = trigger.closest<HTMLElement>(".sp-modal");
    const ownControl = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)].find(control =>
        control.closest(".sp-container") === root);
    if (dialog?.closest(".sp-container") === root) {
        dialog.style.display = "none";
        ownControl(".sp-open-details")?.setAttribute("aria-expanded", "false");
    }
    const variables = trigger.closest<HTMLElement>(".sp-variables-container");
    if (variables?.closest(".sp-container") === root) {
        variables.style.display = "none";
        ownControl(".sp-show-variables")?.setAttribute("aria-expanded", "false");
    }
    const target = candidates[0];
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({preventScroll: true});
    target.scrollIntoView({block: "center", inline: "nearest"});
}

function sourceButton(inventory: ReferenceInventory, index: number, role: string) {
    const action = inventory.actions[index];
    return renderElement("button", {
        type: "button", className: "sp-reference-source link text-color-blue",
        textContent: `Action ${index + 1}: ${action.title}`, dir: "auto",
        "data-reference-action": String(index), "data-reference-role": role,
        ariaLabel: `Go to action ${index + 1}: ${action.title}`,
        onclick: (event: MouseEvent) => navigateOccurrence(event, index),
    });
}

function typeDescription(occurrence: ReferenceOccurrence, types: Record<string, string>) {
    const reference = occurrence.reference;
    const parts = [referenceTypeLabel(String(reference.Type))];
    if (typeof reference.PropertyName === "string" && reference.PropertyName) parts.push("Property: " + reference.PropertyName);
    for (const modifier of (reference.Aggrandizements ?? []) as Array<Record<string, string>>) {
        if (modifier.Type === "WFDictionaryValueVariableAggrandizement") parts.push("Key: " + modifier.DictionaryKey);
        if (modifier.Type === "WFPropertyVariableAggrandizement") parts.push("Property: " + modifier.PropertyName);
        if (modifier.Type === "WFCoercionVariableAggrandizement") {
            const type = modifier.CoercionItemClass;
            parts.push("as " + (Object.prototype.hasOwnProperty.call(types, type) ? types[type] : type));
        }
    }
    if (typeof reference.Prompt === "string" && reference.Prompt) parts.push(reference.Prompt);
    return parts.join(" · ");
}

/** The two panels render one shared read-only inventory, with instance-local buttons. */
export function renderReferenceInventory(inventory: ReferenceInventory, types: Record<string, string>) {
    const root = renderElement("section", {className: "sp-reference-inventory", ariaLabel: "Variable references and sources"});
    root.appendChild(renderElement("h3", {textContent: "References and sources"}));
    if (!inventory.entries.length) {
        root.appendChild(renderElement("p", {textContent: "No recognized variable references or definitions."}));
    }
    for (const entry of inventory.entries) {
        const writes = entry.occurrences.filter(occurrence => occurrence.role === "write").length;
        const uses = entry.occurrences.length - writes;
        const status = entry.kind === "output" ? entry.identityConflict ? "Conflicting output identities" : !entry.uuid ? "Output identity not supplied" :
            entry.producerIndices.length === 0 ? "No matching producer" :
            entry.producerIndices.length > 1 ? `${entry.producerIndices.length} matching producers — unresolved` :
            `Producer: action ${entry.producerIndices[0] + 1}` :
            entry.kind === "named" ? `${writes} write${writes === 1 ? "" : "s"} · ${uses} use${uses === 1 ? "" : "s"}` :
            `${uses} use${uses === 1 ? "" : "s"}`;
        const details = renderElement("details", {className: "sp-reference-entry", "data-reference-kind": entry.kind},
            renderElement("summary", {},
                renderElement("bdi", {className: "sp-reference-name", textContent: entry.name}),
                renderElement("span", {className: "sp-reference-status", textContent: status}),
            ),
        );
        if (entry.kind === "output" && entry.producerIndices.length === 1) {
            details.appendChild(sourceButton(inventory, entry.producerIndices[0], "producer"));
        }
        for (const occurrence of entry.occurrences) {
            const action = inventory.actions[occurrence.actionIndex];
            const row = renderElement("div", {className: "sp-reference-occurrence",
                "data-reference-source-index": String(occurrence.actionIndex), "data-reference-path": occurrence.path,
                "data-reference-type": String(occurrence.reference.Type), "data-reference-role": occurrence.role},
                renderElement("span", {className: "sp-reference-operation", textContent: occurrence.operation}),
                sourceButton(inventory, occurrence.actionIndex, "source"),
                renderElement("code", {className: "sp-reference-path", textContent: occurrence.path, dir: "ltr"}),
                renderElement("div", {className: "sp-reference-type", textContent: typeDescription(occurrence, types), dir: "auto"}),
            );
            const context = renderElement("div", {className: "sp-reference-context"});
            for (const index of action.groups) {
                if (context.childNodes.length) context.appendChild(document.createTextNode(" › "));
                context.appendChild(sourceButton(inventory, index, "group"));
            }
            if (action.warnings.length || action.groups.some(index => inventory.actions[index].warnings.length)) {
                context.appendChild(renderElement("span", {className: "sp-presentation-diagnostic", role: "note", textContent: "Group needs review"}));
            }
            if (context.childNodes.length) row.appendChild(context);
            details.appendChild(row);
        }
        root.appendChild(details);
    }
    if (inventory.uninspected.length) {
        const incomplete = renderElement("details", {className: "sp-reference-uninspected"},
            renderElement("summary", {textContent: `${inventory.uninspected.length} unrecognized value${inventory.uninspected.length === 1 ? "" : "s"}`}),
            renderElement("p", {textContent: "These values remain in their action cards. Their references could not be resolved."}),
        );
        for (const value of inventory.uninspected) incomplete.appendChild(renderElement("div", {
            className: "sp-reference-occurrence", "data-reference-path": value.path},
            sourceButton(inventory, value.actionIndex, "source"),
            renderElement("code", {className: "sp-reference-path", textContent: value.path, dir: "ltr"}),
        ));
        root.appendChild(incomplete);
    }
    return root;
}
