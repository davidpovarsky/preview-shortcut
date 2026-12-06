import type {ActionData} from "~/main";
import type {ActionLayout} from "~/action-layout";
import type {ReferenceInventory, ReferenceOccurrence} from "~/reference-index";

export const variableFlowLimits = Object.freeze({
    actions: 4096, variables: 128, uses: 1024, searchSteps: 200000, candidatesPerUse: 128,
});

export interface VariableFlowUse {
    occurrence: ReferenceOccurrence;
    status: "modeled" | "unavailable" | "limit";
    writeIndices: number[];
    unknownWriteIndices: number[];
    mayHaveNoWrite: boolean | null;
    loopCarried: boolean;
    reason?: string;
}
export interface VariableFlowEntry {
    name: string;
    writes: ReferenceOccurrence[];
    uses: VariableFlowUse[];
    totalUses: number;
    omittedUses: number;
}
export interface VariableFlow {
    entries: VariableFlowEntry[];
    diagnostics: string[];
    omittedVariables: number;
    omittedUses: number;
    searchSteps: number;
}
interface Group {
    start: number;
    end: number;
    identifier: string;
    branches: number[];
}
interface FlowGraph {
    predecessors: number[][];
    loopEdges: Map<number, Set<number>>;
}
const supportedGroups = new Set(["conditional", "choosefrommenu", "repeat.count", "repeat.each"]);
const identifier = (action: ActionData) => action.WFWorkflowActionIdentifier.replace(/^is\.workflow\.actions\./, "");
const isWrite = (action: ActionData) => action.WFWorkflowActionIdentifier === "is.workflow.actions.setvariable" ||
    action.WFWorkflowActionIdentifier === "is.workflow.actions.appendvariable";

function literalWriteName(action: ActionData): string | undefined {
    const parameters = action.WFWorkflowActionParameters;
    if (!parameters || typeof parameters !== "object") return;
    const field = Object.getOwnPropertyDescriptor(parameters, "WFVariableName");
    return field && "value" in field && typeof field.value === "string" && field.value ? field.value : undefined;
}

/** Only accepted canonical markers establish branches. An uncertain group refuses the whole model. */
function graphFor(workflow: readonly ActionData[], layout: ActionLayout, diagnostics: string[]): FlowGraph | undefined {
    const count = workflow.length;
    const groups: Group[] = [];
    const open: Group[] = [];
    for (const placement of layout.placements) {
        const index = placement.actionIndex;
        const action = workflow[index];
        const key = identifier(action);
        const parameters = action.WFWorkflowActionParameters;
        if (parameters && Object.prototype.hasOwnProperty.call(parameters, "WFControlFlowMode") && !supportedGroups.has(key)) {
            diagnostics.push("Action " + (index + 1) + " has unsupported control-flow markers.");
        }
        if (placement.role === "start") {
            const group = {start: index, end: -1, identifier: key, branches: []};
            open[placement.depth] = group;
            open.length = placement.depth + 1;
            groups.push(group);
        } else if (placement.role === "branch" || placement.role === "end") {
            const group = open[placement.depth];
            if (!group || group.identifier !== key) {
                diagnostics.push("Action " + (index + 1) + " has no matching canonical group.");
                continue;
            }
            if (placement.role === "branch") group.branches.push(index);
            else {
                group.end = index;
                open.length = placement.depth;
            }
        }
    }
    for (const group of groups) {
        if (!supportedGroups.has(group.identifier) || group.end < 0) {
            diagnostics.push("Group at action " + (group.start + 1) + " is unsupported or incomplete.");
        } else if (group.identifier === "conditional" && group.branches.length > 1) {
            diagnostics.push("If at action " + (group.start + 1) + " has more than one Otherwise marker.");
        } else if (group.identifier === "choosefrommenu" &&
            (!group.branches.length || group.branches[0] !== group.start + 1)) {
            diagnostics.push("Menu at action " + (group.start + 1) + " needs a first item marker before its body.");
        } else if (group.identifier.startsWith("repeat.") && group.branches.length) {
            diagnostics.push("Repeat at action " + (group.start + 1) + " has an unsupported branch.");
        }
    }
    if (diagnostics.length) return;

    // First fix ordinary exits at branch boundaries. Loop end markers also use
    // these exits, so a nested loop cannot fall through into an adjacent branch.
    const next = Array.from({length: count}, (_, index) => index + 1);
    const starts = new Map<number, Group>();
    const loopEnds = new Map<number, Group>();
    for (const group of groups) {
        starts.set(group.start, group);
        if (group.identifier.startsWith("repeat.")) loopEnds.set(group.end, group);
        if (group.identifier === "conditional" && group.branches.length) {
            const beforeOtherwise = group.branches[0] - 1;
            if (beforeOtherwise !== group.start) next[beforeOtherwise] = group.end;
        }
        if (group.identifier === "choosefrommenu") {
            for (let index = 1; index < group.branches.length; index++) next[group.branches[index] - 1] = group.end;
        }
    }
    const predecessors: number[][] = Array.from({length: count + 1}, () => []);
    const loopEdges = new Map<number, Set<number>>();
    if (count) predecessors[0].push(-1);
    for (let index = 0; index < count; index++) {
        const group = starts.get(index);
        const loop = loopEnds.get(index);
        let successors: number[];
        if (group?.identifier === "conditional") {
            const otherwise = group.branches[0];
            successors = [otherwise === index + 1 ? group.end : index + 1, otherwise ?? group.end];
        } else if (group?.identifier === "choosefrommenu") {
            successors = group.branches;
        } else if (group) {
            // Counts and collection values are not evaluated: include zero and
            // arbitrary later iterations. Header inputs are read only on entry.
            successors = [index + 1, group.end];
        } else if (loop) {
            successors = [loop.start + 1, next[index]];
            const sources = loopEdges.get(loop.start + 1) ?? new Set<number>();
            sources.add(index);
            loopEdges.set(loop.start + 1, sources);
        } else successors = [next[index]];
        for (const successor of new Set(successors)) predecessors[successor].push(index);
    }
    return {predecessors, loopEdges};
}

const unresolved = (occurrence: ReferenceOccurrence, status: "unavailable" | "limit", reason: string): VariableFlowUse => ({
    occurrence, status, writeIndices: [], unknownWriteIndices: [], mayHaveNoWrite: null, loopCarried: false, reason,
});

/**
 * Static possible last write actions, not values or runtime observations.
 * Uses precede the write at their own action. Add remains a last write, not a
 * claim that earlier contents were replaced. Ordinary actions fall through;
 * conditions, counts, cancellation, external effects and early exits are not evaluated.
 */
export function analyzeVariableFlow(workflow: readonly ActionData[], inventory: ReferenceInventory, layout: ActionLayout): VariableFlow {
    const result: VariableFlow = {entries: [], diagnostics: [], omittedVariables: 0, omittedUses: 0, searchSteps: 0};
    if (workflow.length !== inventory.actions.length || inventory.actions.some((action, index) => action.index !== index) ||
        layout.actionCount !== workflow.length || layout.placements.length !== workflow.length ||
        layout.placements.some((placement, index) => placement.actionIndex !== index)) {
        result.diagnostics.push("The original action sequence, reference inventory and group layout do not match.");
    }
    if (workflow.length > variableFlowLimits.actions) {
        result.diagnostics.push("Flow is not analyzed beyond " + variableFlowLimits.actions + " actions.");
    }
    for (const diagnostic of layout.diagnostics) {
        result.diagnostics.push("Action " + (diagnostic.actionIndex + 1) + ": " + diagnostic.message);
    }
    if (!layout.diagnostics.length && inventory.actions.some(action => action.warnings.length)) {
        result.diagnostics.push("The stored reference group context needs review.");
    }
    const graph = result.diagnostics.length ? undefined : graphFor(workflow, layout, result.diagnostics);
    const unknownWrites = new Set<number>();
    workflow.forEach((action, index) => {
        if (isWrite(action) && literalWriteName(action) === undefined) unknownWrites.add(index);
    });
    const named = inventory.entries.filter(entry => entry.kind === "named");
    result.omittedVariables = Math.max(0, named.length - variableFlowLimits.variables);
    let admittedUses = 0;
    for (const entry of named.slice(0, variableFlowLimits.variables)) {
        const uses = entry.occurrences.filter(occurrence => occurrence.role === "use");
        const writes = entry.occurrences.filter(occurrence => occurrence.role === "write" &&
            occurrence.actionIndex >= 0 && occurrence.actionIndex < workflow.length &&
            isWrite(workflow[occurrence.actionIndex]) && literalWriteName(workflow[occurrence.actionIndex]) === entry.name);
        const variable: VariableFlowEntry = {name: entry.name, writes, uses: [], totalUses: uses.length, omittedUses: 0};
        const exactWrites = new Set(writes.map(occurrence => occurrence.actionIndex));
        const cached = new Map<number, VariableFlowUse>();
        for (const occurrence of uses) {
            if (admittedUses >= variableFlowLimits.uses) {
                variable.omittedUses++;
                result.omittedUses++;
                continue;
            }
            admittedUses++;
            const previous = cached.get(occurrence.actionIndex);
            if (previous) {
                variable.uses.push({...previous, occurrence});
                continue;
            }
            let resolution: VariableFlowUse;
            if (!graph || occurrence.actionIndex < 0 || occurrence.actionIndex >= workflow.length) {
                resolution = unresolved(occurrence, "unavailable", "Group structure or action identity needs review; this use is not analyzed.");
            } else {
                const candidates = new Set<number>();
                const unknown = new Set<number>();
                const visited = new Set<number>();
                const queue: number[] = [];
                let noWrite = false;
                let loopCarried = false;
                let limit = "";
                const enqueue = (target: number) => {
                    for (const predecessor of graph.predecessors[target]) {
                        if (graph.loopEdges.get(target)?.has(predecessor)) loopCarried = true;
                        queue.push(predecessor);
                    }
                };
                enqueue(occurrence.actionIndex);
                while (queue.length) {
                    const index = queue.pop()!;
                    if (index === -1) {noWrite = true; continue;}
                    if (visited.has(index)) continue;
                    if (result.searchSteps >= variableFlowLimits.searchSteps) {
                        limit = "The " + variableFlowLimits.searchSteps + "-step analysis limit was reached.";
                        break;
                    }
                    visited.add(index);
                    result.searchSteps++;
                    if (exactWrites.has(index)) candidates.add(index);
                    else {
                        // A dynamic target may name this variable or another one.
                        // Retain earlier possibilities as well as the unknown effect.
                        if (unknownWrites.has(index)) unknown.add(index);
                        enqueue(index);
                    }
                    if (candidates.size > variableFlowLimits.candidatesPerUse || unknown.size > variableFlowLimits.candidatesPerUse) {
                        limit = "More than " + variableFlowLimits.candidatesPerUse + " candidate write actions reach this use.";
                        break;
                    }
                }
                resolution = limit ? unresolved(occurrence, "limit", limit) : {
                    occurrence, status: "modeled", writeIndices: [...candidates].sort((a, b) => a - b),
                    unknownWriteIndices: [...unknown].sort((a, b) => a - b), mayHaveNoWrite: noWrite, loopCarried,
                };
            }
            cached.set(occurrence.actionIndex, resolution);
            variable.uses.push(resolution);
        }
        result.entries.push(variable);
    }
    // Counts include uses in variables that were not admitted at all.
    for (const entry of named.slice(variableFlowLimits.variables)) {
        result.omittedUses += entry.occurrences.filter(occurrence => occurrence.role === "use").length;
    }
    return result;
}
