import {renderValue} from "~/value";
import {renderActionHeader} from "~/render";
import {actions} from "~/actions";
import type {ActionDefinition} from "~/actions";

import {Colors} from "~/colors";

interface RepeatWithEachParameters {
    WFInput: string | object,
    WFControlFlowMode: number,
}

const presentation = {kind: 'group', start: 'Repeat with Each Item', end: 'End Repeat'} as const;

export default {
    layout: presentation,
    icon: 'arrow_2_circlepath_circle_fill',
    background: Colors.Gray,
    render: (container: HTMLElement, params: RepeatWithEachParameters) => {
        const actionData: ActionDefinition = {...actions['repeat.each']};
        let header: HTMLElement[] = [];

        if (params['WFControlFlowMode'] === 0) {
            actionData.title = 'Repeat with each item in';
            header.push(renderValue(params['WFInput'] ?? null, 'Items'));
        } else {
            actionData.title = presentation.end;
        }

        return renderActionHeader(actionData, ...header);
    }
}
