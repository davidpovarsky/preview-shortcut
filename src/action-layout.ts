import type {ActionPresentation} from './presentation';

export interface LayoutAction {
    WFWorkflowActionIdentifier: string
    WFWorkflowActionParameters?: object
}

export interface PresentationDiagnostic {
    /** Original, zero-based index. Repeated actions remain distinct. */
    actionIndex: number
    code: string
    message: string
}

export interface ActionPlacement {
    actionIndex: number
    depth: number
    role: 'action' | 'start' | 'branch' | 'end'
}

export interface ActionLayout {
    actionCount: number
    placements: ActionPlacement[]
    diagnostics: PresentationDiagnostic[]
}

/** A presentation of the original action sequence, never a repaired workflow. */
export function layoutActions(
    workflow: readonly LayoutAction[],
    definitions: Record<string, ActionPresentation>,
): ActionLayout {
    const placements: ActionPlacement[] = [];
    const diagnostics: PresentationDiagnostic[] = [];
    const groups: Array<{identifier: string; id: string; actionIndex: number}> = [];
    const warn = (actionIndex: number, code: string, message: string) => {
        diagnostics.push({actionIndex, code, message});
    };

    workflow.forEach((action, actionIndex) => {
        const identifier = action.WFWorkflowActionIdentifier.replace(/^is\.workflow\.actions\./, '');
        const template = definitions[identifier]?.layout;
        const placement: ActionPlacement = {actionIndex, depth: groups.length, role: 'action'};
        placements.push(placement);
        // An opaque action's similarly named fields are not a group contract.
        if (!template) return;
        const params = (action.WFWorkflowActionParameters ?? {}) as Record<string, unknown>;
        const mode = params.WFControlFlowMode;
        const id = params.GroupingIdentifier;
        if (mode !== 0 && mode !== 1 && mode !== 2) {
            warn(actionIndex, 'invalid-control-flow-mode', 'The group marker has no valid control flow mode.');
            return;
        }
        if (typeof id !== 'string' || !id.length) {
            warn(actionIndex, 'missing-group-identifier', 'The group marker has no grouping identifier.');
            return;
        }
        if (mode === 0) {
            if (groups.some(group => group.id === id)) {
                warn(actionIndex, 'duplicate-group-identifier', 'This grouping identifier is already open.');
                return;
            }
            placement.role = 'start';
            groups.push({identifier, id, actionIndex});
            return;
        }

        const group = groups[groups.length - 1];
        if (!group || group.id !== id || group.identifier !== identifier) {
            warn(actionIndex, 'unmatched-group-marker', 'This group marker does not match the open group.');
            return;
        }
        if (mode === 1 && !template.middle) {
            warn(actionIndex, 'unexpected-group-branch', 'This group does not support a branch marker.');
            return;
        }
        placement.depth = groups.length - 1;
        placement.role = mode === 1 ? 'branch' : 'end';
        if (mode === 2) groups.pop();
    });
    for (const group of groups) {
        warn(group.actionIndex, 'unclosed-group', 'This group has no matching end marker.');
    }
    return {actionCount: workflow.length, placements, diagnostics};
}
