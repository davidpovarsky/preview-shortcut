import type {ActionData} from "~/main";
import type {ActionLayout} from "~/action-layout";
import type {ReferenceInventory} from "~/reference-index";
import type {VariableFlowUse} from "~/variable-flow";
import {analyzeVariableFlow, variableFlowLimits} from "~/variable-flow";
import {renderElement} from "~/element";
import {navigateOccurrence} from "~/reference-panel";

function sourceButton(inventory: ReferenceInventory, index: number, role: string, prefix = "") {
    const title = inventory.actions[index]?.title ?? "Stored action";
    return renderElement("button", {
        type: "button", className: "sp-variable-flow-source link text-color-blue", dir: "auto",
        textContent: prefix + "Action " + (index + 1) + ": " + title,
        "data-variable-flow-action": String(index), "data-variable-flow-role": role,
        ariaLabel: "Go to action " + (index + 1) + ": " + title,
        onclick: (event: MouseEvent) => navigateOccurrence(event, index),
    });
}
function statusText(use: VariableFlowUse) {
    if (use.status !== "modeled") return "Not analyzed";
    const parts = [use.writeIndices.length + " possible last write" + (use.writeIndices.length === 1 ? "" : "s")];
    if (use.mayHaveNoWrite) parts.push("a path may have no earlier write");
    if (use.unknownWriteIndices.length) parts.push("dynamic write target");
    if (use.loopCarried) parts.push("loop paths");
    return parts.join(" · ");
}
function useRow(inventory: ReferenceInventory, use: VariableFlowUse, writes: Map<number, string>) {
    const occurrence = use.occurrence;
    const row = renderElement("details", {
        className: "sp-variable-flow-use", "data-variable-use-index": String(occurrence.actionIndex),
        "data-variable-use-path": occurrence.path, "data-variable-analysis-status": use.status,
        "data-variable-may-have-no-write": use.mayHaveNoWrite === null ? "unknown" : String(use.mayHaveNoWrite),
        "data-variable-loop-carried": String(use.loopCarried),
    }, renderElement("summary", {},
        renderElement("span", {textContent: "Use at action " + (occurrence.actionIndex + 1), dir: "auto"}),
        renderElement("code", {className: "sp-variable-flow-path", textContent: occurrence.path, dir: "ltr"}),
        renderElement("span", {className: "sp-variable-flow-status", textContent: statusText(use), dir: "auto"}),
    )) as HTMLDetailsElement;
    let filled = false;
    row.addEventListener("toggle", () => {
        if (!row.open || filled) return;
        filled = true;
        const body = renderElement("div", {className: "sp-variable-flow-use-body"});
        body.appendChild(sourceButton(inventory, occurrence.actionIndex, "use", "Read: "));
        const context = inventory.actions[occurrence.actionIndex]?.groups ?? [];
        if (context.length) {
            const groups = renderElement("div", {className: "sp-variable-flow-context"});
            groups.appendChild(renderElement("span", {textContent: "Within: ", dir: "auto"}));
            for (const index of context) groups.appendChild(sourceButton(inventory, index, "group"));
            body.appendChild(groups);
        }
        if (use.status !== "modeled") {
            body.appendChild(renderElement("p", {className: "sp-variable-flow-note", role: "note",
                textContent: use.reason ?? "This use is not analyzed.", dir: "auto"}));
        } else {
            for (const index of use.writeIndices) body.appendChild(sourceButton(inventory, index, "write", (writes.get(index) ?? "Write") + ": "));
            if (use.mayHaveNoWrite) body.appendChild(renderElement("p", {className: "sp-variable-flow-note", role: "note", dir: "auto",
                textContent: "A modeled path reaches this use without an earlier recognized Set or Add for this name."}));
            if (use.loopCarried) body.appendChild(renderElement("p", {className: "sp-variable-flow-note", role: "note", dir: "auto",
                textContent: "Paths from earlier loop iterations were considered. One action may execute more than once."}));
            if (use.unknownWriteIndices.length) {
                body.appendChild(renderElement("p", {className: "sp-variable-flow-note", role: "note", dir: "auto",
                    textContent: "These actions have a dynamic or missing variable name. Their effect on this name is unknown."}));
                for (const index of use.unknownWriteIndices) body.appendChild(sourceButton(inventory, index, "unknown-write", "Unknown target: "));
            }
        }
        row.appendChild(body);
    });
    return row;
}

/** Adds static flow context; the original shared reference inventory remains intact. */
export function renderVariableFlow(workflow: readonly ActionData[], inventory: ReferenceInventory, layout: ActionLayout): HTMLElement {
    const flow = analyzeVariableFlow(workflow, inventory, layout);
    const root = renderElement("section", {className: "sp-variable-flow", ariaLabel: "Possible variable writes"});
    root.appendChild(renderElement("h3", {textContent: "Possible variable writes"}));
    root.appendChild(renderElement("p", {className: "sp-variable-flow-help", dir: "auto",
        textContent: "Explore possible last write actions for each named-variable use. Branches remain alternatives and loops may run zero or more times. The preview does not run the shortcut or determine variable values. Add may keep earlier contents."}));
    if (flow.diagnostics.length) {
        const note = renderElement("div", {className: "sp-variable-flow-diagnostics", role: "note", dir: "auto"});
        for (const diagnostic of flow.diagnostics) note.appendChild(renderElement("p", {textContent: diagnostic, dir: "auto"}));
        root.appendChild(note);
    }
    if (!flow.entries.length) root.appendChild(renderElement("p", {textContent: "No recognized named variables.", dir: "auto"}));
    for (const entry of flow.entries) {
        const details = renderElement("details", {className: "sp-variable-flow-variable", "data-variable-flow-name": entry.name},
            renderElement("summary", {}, renderElement("bdi", {textContent: entry.name}),
                renderElement("span", {className: "sp-variable-flow-status", dir: "auto",
                    textContent: entry.totalUses + " recognized use" + (entry.totalUses === 1 ? "" : "s")})),
        ) as HTMLDetailsElement;
        const writes = new Map(entry.writes.map(occurrence => [occurrence.actionIndex, occurrence.operation]));
        let rendered = 0;
        let initialized = false;
        const more = renderElement("button", {type: "button", className: "sp-variable-flow-more",
            textContent: "Show more uses", onclick: () => appendPage(true)}) as HTMLButtonElement;
        const appendPage = (moveFocus: boolean) => {
            const first = rendered;
            const limit = Math.min(rendered + 50, entry.uses.length);
            more.remove();
            for (; rendered < limit; rendered++) details.appendChild(useRow(inventory, entry.uses[rendered], writes));
            if (rendered < entry.uses.length) {
                more.textContent = "Show more uses (" + rendered + " of " + entry.uses.length + " shown)";
                details.appendChild(more);
            }
            if (moveFocus) (details.querySelectorAll<HTMLElement>(".sp-variable-flow-use > summary")[first])?.focus();
        };
        details.addEventListener("toggle", () => {
            if (!details.open || initialized) return;
            initialized = true;
            if (!entry.totalUses) details.appendChild(renderElement("p", {textContent: "No recognized uses of this name.", dir: "auto"}));
            appendPage(false);
            if (entry.omittedUses) details.appendChild(renderElement("p", {className: "sp-variable-flow-note", dir: "auto",
                textContent: entry.omittedUses + " uses are not analyzed because the shared " + variableFlowLimits.uses + "-use limit was reached."}));
        });
        root.appendChild(details);
    }
    if (flow.omittedVariables || flow.omittedUses) {
        root.appendChild(renderElement("p", {className: "sp-variable-flow-note", role: "note", dir: "auto",
            textContent: "Analysis limits: " + flow.omittedVariables + " named variables and " + flow.omittedUses +
                " uses are not analyzed. The original reference inventory is still available below."}));
    }
    return root;
}
