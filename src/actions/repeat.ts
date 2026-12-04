import {renderValue} from "~/value";
import {renderActionHeader} from "~/render";
import {actions, actionText} from "~/actions";
import type {ActionDefinition} from "~/actions";

import {Colors} from "~/colors";

interface RepeatParameters {
    WFRepeatCount: string | object,
    WFControlFlowMode: number
}

const presentation = {kind: 'group', start: 'Repeat', end: 'End Repeat'} as const;

export default {
    layout: presentation,
    icon: 'arrow_2_squarepath',
    background: Colors.Gray,
    render: (container: HTMLElement, params: RepeatParameters) => {
        const actionData: ActionDefinition = {...actions['repeat.count']};
        let header: HTMLElement[] = [];

        if (params['WFControlFlowMode'] === 0) {
            actionData.title = 'Repeat';
            header.push(renderValue(params['WFRepeatCount'] ?? null, 'Times'), actionText('times'));
        } else {
            actionData.title = presentation.end;
        }

        return renderActionHeader(actionData, ...header);
    }
}
