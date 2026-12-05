import type {ActionData} from "./main";
import type {ActionPresentation} from "./presentation";
import {layoutActions} from "~/action-layout";
import {isReferenceEnvelope, tokenStringSegments} from "~/token-string";
import {dictionaryRowPresentation} from "~/dictionary-value";

export interface ReferenceAction {
    index: number;
    title: string;
    groups: number[];
    warnings: string[];
}
export interface ReferenceOccurrence {
    actionIndex: number;
    path: string;
    role: "write" | "use";
    operation: string;
    reference: Record<string, unknown>;
}
export interface ReferenceEntry {
    kind: "named" | "output" | "dynamic";
    name: string;
    type: string;
    uuid?: string;
    identityConflict: boolean;
    producerIndices: number[];
    occurrences: ReferenceOccurrence[];
}
export interface ReferenceInventory {
    actions: ReferenceAction[];
    entries: ReferenceEntry[];
    uninspected: Array<{actionIndex: number; path: string}>;
}

const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key);
const record = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value);
const childPath = (path: string, key: string) => path + "/" + key.replace(/~/g, "~0").replace(/\//g, "~1");
const labels: Record<string, string> = {
    Variable: "Named variable", ActionOutput: "Action output", CurrentDate: "Current Date",
    ExtensionInput: "Shortcut Input", Clipboard: "Clipboard", Ask: "Ask Each Time", DeviceDetails: "Device Details",
};
export const referenceTypeLabel = (type: string) => own(labels, type) ? labels[type] : type;

/** Inventory declared references; this is not runtime variable or output-type inference. */
export function referenceInventory(
    workflow: readonly ActionData[], definitions: Record<string, ActionPresentation>,
): ReferenceInventory {
    const layout = layoutActions(workflow, definitions);
    const stack: Array<{start: number; branch?: number}> = [];
    const flatten = (groups: typeof stack) => groups.flatMap(group =>
        group.branch === undefined ? [group.start] : [group.start, group.branch]);
    const actions: ReferenceAction[] = [];
    const warnings = new Map<number, string[]>();
    for (const diagnostic of layout.diagnostics) {
        const messages = warnings.get(diagnostic.actionIndex) ?? [];
        messages.push(diagnostic.message);
        warnings.set(diagnostic.actionIndex, messages);
    }
    for (const placement of layout.placements) {
        const action = workflow[placement.actionIndex];
        const id = action.WFWorkflowActionIdentifier.replace(/^is\.workflow\.actions\./, "");
        const definition = own(definitions, id) ? definitions[id] : undefined;
        const params = (action.WFWorkflowActionParameters ?? {}) as Record<string, unknown>;
        let groups: number[];
        if (placement.role === "branch") {
            groups = [...flatten(stack.slice(0, placement.depth)), stack[placement.depth].start];
            stack[placement.depth].branch = placement.actionIndex;
            stack.length = placement.depth + 1;
        } else if (placement.role === "end") {
            groups = flatten(stack.slice(0, placement.depth + 1));
            stack.length = placement.depth;
        } else {
            stack.length = placement.depth;
            groups = flatten(stack);
            if (placement.role === "start") stack.push({start: placement.actionIndex});
        }
        let title = definition?.title ?? id;
        if (definition?.layout && placement.role !== "action") {
            title = placement.role === "start" ? definition.layout.start :
                placement.role === "branch" ? definition.layout.middle! : definition.layout.end;
            if (id === "choosefrommenu" && placement.role === "branch" && typeof params.WFMenuItemTitle === "string") {
                title += ": " + params.WFMenuItemTitle;
            }
        }
        actions.push({index: placement.actionIndex, title, groups,
            warnings: warnings.get(placement.actionIndex) ?? []});
    }

    const producers = new Map<string, number[]>();
    workflow.forEach((action, index) => {
        const uuid = (action.WFWorkflowActionParameters as Record<string, unknown> | undefined)?.UUID;
        if (typeof uuid === "string" && uuid) {
            const indices = producers.get(uuid) ?? [];
            indices.push(index);
            producers.set(uuid, indices);
        }
    });
    const entries = new Map<string, ReferenceEntry>();
    const uninspected: ReferenceInventory["uninspected"] = [];
    const add = (actionIndex: number, path: string, reference: Record<string, unknown>, role: "write" | "use" = "use", operation = "Use") => {
        const type = String(reference.Type);
        const kind = type === "Variable" ? "named" : type === "ActionOutput" ? "output" : "dynamic";
        const suppliedUUID = reference.OutputUUID ?? reference.UUID;
        const uuid = typeof suppliedUUID === "string" && suppliedUUID ? suppliedUUID : undefined;
        const identityConflict = kind === "output" && typeof reference.OutputUUID === "string" && !!reference.OutputUUID &&
            typeof reference.UUID === "string" && !!reference.UUID && reference.OutputUUID !== reference.UUID;
        const name = String(reference.VariableName ?? reference.Variable ?? reference.OutputName ?? reference.PropertyName ?? referenceTypeLabel(type));
        const key = JSON.stringify([kind, type, kind === "output" ? uuid ?? name : kind === "named" ? name : reference.PropertyName ?? null,
            ...(identityConflict ? [reference.OutputUUID, reference.UUID] : [])]);
        let entry = entries.get(key);
        if (!entry) {
            const producerIndices = kind === "output" && uuid && !identityConflict ? producers.get(uuid) ?? [] : [];
            const producerName = producerIndices.length === 1 ?
                (workflow[producerIndices[0]].WFWorkflowActionParameters as Record<string, unknown> | undefined)?.CustomOutputName : undefined;
            entry = {kind, type, uuid, identityConflict, name: kind === "dynamic" ? referenceTypeLabel(type) :
                typeof producerName === "string" && producerName ? producerName : name, producerIndices, occurrences: []};
            entries.set(key, entry);
        }
        entry.occurrences.push({actionIndex, path, role, operation, reference});
    };

    workflow.forEach((action, actionIndex) => {
        const params = action.WFWorkflowActionParameters;
        if (!record(params)) return;
        const identifier = action.WFWorkflowActionIdentifier;
        if ((identifier === "is.workflow.actions.setvariable" || identifier === "is.workflow.actions.appendvariable") &&
            typeof params.WFVariableName === "string" && params.WFVariableName) {
            add(actionIndex, "/WFVariableName", {Type: "Variable", VariableName: params.WFVariableName},
                "write", identifier.endsWith("setvariable") ? "Set" : "Add");
        }
        if (identifier === "is.workflow.actions.getvariable" && typeof params.WFVariable === "string" && params.WFVariable) {
            add(actionIndex, "/WFVariable", {Type: "Variable", VariableName: params.WFVariable}, "use", "Read");
        }

        // Iterative traversal retains repeated occurrences at different paths.
        // Only ancestors, not globally seen objects, block cycles in object inputs.
        const active = new Set<object>();
        const pending: Array<{value: unknown; path: string; leave?: boolean}> = [{value: params, path: ""}];
        while (pending.length) {
            const item = pending.pop()!;
            const value = item.value;
            if (value === null || typeof value !== "object") continue;
            if (item.leave) {active.delete(value); continue;}
            if (active.has(value)) {uninspected.push({actionIndex, path: item.path}); continue;}
            if (isReferenceEnvelope(value)) {add(actionIndex, item.path, value.Value); continue;}
            const segments = tokenStringSegments(value);
            if (segments !== null && record(value) && record(value.Value) && record(value.Value.attachmentsByRange)) {
                const ranges = Object.entries(value.Value.attachmentsByRange).sort(([a], [b]) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
                for (const [range, reference] of ranges) add(actionIndex,
                    childPath(childPath(childPath(item.path, "Value"), "attachmentsByRange"), range), reference as Record<string, unknown>);
                continue;
            }
            if (record(value) && own(value, "Variable") && Object.keys(value).length === 1 && isReferenceEnvelope(value.Variable)) {
                add(actionIndex, childPath(item.path, "Variable"), value.Variable.Value);
                continue;
            }
            if (record(value)) {
                const marker = value.WFSerializationType;
                const plainString = (marker === undefined || marker === "WFTextTokenString") && record(value.Value) &&
                    typeof value.Value.string === "string" && Object.keys(value.Value).length === 1 &&
                    Object.keys(value).every(key => key === "Value" || key === "WFSerializationType");
                if (plainString) continue;
                if (own(value, "WFSerializationType")) {
                    if (marker === "WFDictionaryFieldValue" || marker === "WFArrayParameterState") {
                        const row = dictionaryRowPresentation({WFItemType: marker === "WFDictionaryFieldValue" ? 1 : 2, WFValue: value});
                        if (!row.children) {uninspected.push({actionIndex, path: item.path}); continue;}
                    } else {
                        // Complete scalar values contain no reference to inspect.
                        if (!(marker === "WFNumberSubstitutableState" && typeof value.Value === "boolean" &&
                            Object.keys(value).every(key => key === "Value" || key === "WFSerializationType"))) {
                            uninspected.push({actionIndex, path: item.path});
                        }
                        continue;
                    }
                } else if ((record(value.Value) && ["Type", "attachmentsByRange", "string"].some(key => own(value.Value as object, key))) ||
                    own(value, "Variable")) {
                    uninspected.push({actionIndex, path: item.path}); continue;
                }
                if (own(value, "WFItemType") && dictionaryRowPresentation(value).raw) {
                    uninspected.push({actionIndex, path: item.path}); continue;
                }
            }
            active.add(value);
            pending.push({...item, leave: true});
            const children = Array.isArray(value) ? value.map((child, index) => [String(index), child] as const) : Object.entries(value);
            for (let i = children.length - 1; i >= 0; i--) pending.push({value: children[i][1], path: childPath(item.path, children[i][0])});
        }
    });
    return {actions, entries: [...entries.values()], uninspected};
}
