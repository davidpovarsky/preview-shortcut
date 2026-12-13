import {contentItemTypes, getActionByUUID, renderDictionary, renderInlineIcon} from "~/render";
import type {Aggrandizement, Value} from "~/actions/dictionary";
import {renderElement} from "~/element";
import {isReferenceEnvelope, tokenStringSegments} from "~/token-string";
import {dictionaryRowPresentation} from "~/dictionary-value";

export function renderValue(value?: any, placeholder: string = 'Value'): HTMLElement {
    const container = document.createElement('div');
    if (value || typeof value === 'boolean' || value === 0 || value === '') {
        container.className = 'sp-value';
        switch (typeof value) {
            case 'string':
                renderLiteralText(container, value);
                break;
            case 'number':
                container.textContent = `${value}`;
                break;
            case 'boolean':
                container.className = '';
                // The original toggle is a static graphic: its input is hidden by CSS.
                container.setAttribute('role', 'img');
                container.setAttribute('aria-label', value ? 'True' : 'False');

                const label = document.createElement('label');
                label.className = 'toggle';

                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                if (value) {
                    checkbox.setAttribute('checked', '');
                }
                label.appendChild(checkbox);

                const icon = document.createElement('span');
                icon.className = 'toggle-icon';
                label.appendChild(icon);

                container.appendChild(label);
                break
            case 'object':
                renderObjectValue(container, value);
                break;
            default:
                container.innerText = '[Unsupported Value]';
        }
    } else if (placeholder) {
        container.className = 'sp-placeholder-value';
        container.textContent = placeholder;
    }
    return container;
}

export function renderUnstyledValue(value?: any, placeholder: string = 'Value') {
    const renderedValue = renderValue(value, placeholder);
    renderedValue.classList.add('sp-value', 'sp-unstyled-value');
    return renderedValue;
}

// Match the original Parameters explorer's quoted-empty presentation.
// The named static marker is distinct from a missing-value placeholder.
function renderLiteralText(container: HTMLElement, value: string) {
    if (value === '') {
        container.classList.add('sp-empty-value');
        container.setAttribute('role', 'img');
        container.setAttribute('aria-label', 'Empty text');
        container.textContent = '""';
    } else {
        container.textContent = value;
    }
}

function getAggrandizements(aggrandizements: Aggrandizement[]): string {
    let varRef = ""
    if (aggrandizements && arguments.length) {
        for (let aggr of aggrandizements) {
            let getAs: string = ""
            let coerce: string = ""
            if (aggr.PropertyName) {
                getAs = aggr.PropertyName
            }

            switch (aggr.Type) {
                case 'WFDictionaryValueVariableAggrandizement':
                    // @ts-ignore
                    getAs = aggr.DictionaryKey
                    break;
                case 'WFCoercionVariableAggrandizement': {
                    // Unknown class names keep their authored label, including
                    // names inherited from Object.prototype.
                    // @ts-ignore
                    const className: string = aggr.CoercionItemClass
                    const label = Object.prototype.hasOwnProperty.call(contentItemTypes, className)
                        ? contentItemTypes[className as keyof typeof contentItemTypes] : undefined
                    coerce = label ?? className
                    break;
                }
            }
            if (getAs.length) varRef += ` (${getAs})`;
            if (coerce.length) varRef += ` (${coerce})`;
        }
    }

    return varRef
}

function getAttachmentPosition(position: string): number {
    const matches = position.match(/{(\d+), (\d+)}/)
    if (matches && matches.length) {
        return Number(matches[1]);
    }

    return 0
}

function renderQuantityPart(part?: string | number | object): HTMLElement {
    const element = renderElement('span');
    if (typeof part === 'object') {
        renderObjectValue(element, part);
        return element;
    }

    element.textContent = part === undefined ? '' : String(part);
    return element;
}

function renderObjectValue(container: HTMLElement, value?: any) {
    if (!value) {
        container.innerText = '';
        return;
    }

    if (value.WFSerializationType === 'WFDictionaryFieldValue' ||
        value.WFSerializationType === 'WFArrayParameterState') {
        // Reuse the original field decoder; a nested property alone is not
        // evidence of a dictionary. Keep opaque or malformed envelopes whole.
        const row = dictionaryRowPresentation({
            WFItemType: value.WFSerializationType === 'WFDictionaryFieldValue' ? 1 : 2,
            WFValue: value,
        });
        if (row.children !== undefined) {
            container.appendChild(renderDictionary(row.children));
        } else {
            renderRawValue(container, value);
        }
        return;
    }

    let varName;
    let varType;
    let varUUID;
    let prompt;
    let aggrandizements: Aggrandizement[] = []
    if (value.Value) {
        if (typeof value.Value !== 'object' || Array.isArray(value.Value) ||
            Object.keys(value).some(key => key !== 'Value' && key !== 'WFSerializationType')) {
            renderRawValue(container, value);
            return;
        }
        if (value.Value.attachmentsByRange) {
            const segments = tokenStringSegments(value);
            if (!segments) {
                renderRawValue(container, value);
                return;
            }
            if (segments.length === 1 && 'text' in segments[0] && segments[0].text === '') {
                renderLiteralText(container, '');
                return;
            }
            for (const segment of segments) {
                if ('text' in segment) {
                    container.appendChild(document.createTextNode(segment.text));
                    continue;
                }
                const attachment = segment.attachment;
                const varTypeName = attachment.OutputName ?? attachment.Variable ?? attachment.VariableName ?? attachment.PropertyName;
                container.appendChild(renderInlineRef(
                    attachment.Aggrandizements as Aggrandizement[],
                    String(varTypeName ?? attachment.Type),
                    attachment.Type as string,
                    attachment.OutputUUID as string,
                    attachment.Prompt as string,
                ));
            }
            return;
        }

        if (typeof value.Value["string"] === 'string') {
            if ((value.WFSerializationType !== undefined && value.WFSerializationType !== 'WFTextTokenString') ||
                Object.keys(value.Value).length !== 1 || Object.keys(value).some(key => key !== 'Value' && key !== 'WFSerializationType')) {
                renderRawValue(container, value);
                return;
            }
            renderLiteralText(container, value.Value["string"]);
            return;
        }

        if (value.WFSerializationType === 'WFQuantityFieldValue') {
            container.append(
                renderQuantityPart(value.Value.Magnitude),
                ' ',
                renderQuantityPart(value.Value.Unit),
            );
            return;
        }

        varName = value.Value.VariableName ?? value.Value.Variable ?? value.Value.OutputName ?? value.Value.PropertyName;
        varType = value.Value.Type;
        varUUID = value.Value.OutputUUID ?? value.Value.UUID;
        prompt = value.Value?.Prompt;

        if (value.Value.Aggrandizements) {
            aggrandizements = value.Value.Aggrandizements
        }

        if (!isReferenceEnvelope(value)) {
            renderRawValue(container, value);
            return;
        }
    } else if (value.Variable) {
        const variableValue = value.Variable?.Value;
        // Native conditional inputs may carry the explicit Variable discriminator.
        // Every unknown field or mismatched type still keeps the complete value raw.
        if (Object.keys(value).some(key => key !== 'Variable' && key !== 'Type') ||
            (Object.prototype.hasOwnProperty.call(value, 'Type') && value.Type !== 'Variable') ||
            !isReferenceEnvelope(value.Variable)) {
            renderRawValue(container, value);
            return;
        }
        varName = variableValue.VariableName ?? variableValue.Variable ?? variableValue.OutputName ?? variableValue.PropertyName;
        varType = variableValue.Type;
        varUUID = variableValue.OutputUUID
        if (value.Variable.Value.Aggrandizements) {
            aggrandizements = value.Variable.Value.Aggrandizements
        }
    } else if (value.workflowName) {
        if (Object.keys(value).length === 1 && typeof value.workflowName === 'string') {
            container.innerText = value.workflowName;
        } else {
            renderRawValue(container, value);
        }
        return;
    } else {
        renderRawValue(container, value);
        return;
    }

    if (!varName && varType === 'ExtensionInput') {
        varName = "Shortcut Input"
    }

    container.appendChild(
        renderInlineRef(aggrandizements, varName, varType, varUUID, prompt),
    );
}

function renderRawValue(container: HTMLElement, value: unknown) {
    container.classList.add('sp-raw-value');
    container.textContent = JSON.stringify(value, null, 2);
}

export function escapeHTML(unsafe: string): string {
    return unsafe.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#039;")
}

function globalIcon(valueType: string) {
    let icon = 'f_cursive';
    if (valueType !== 'Variable') {
        icon = 'globe';
    }
    switch (valueType) {
        case 'DeviceDetails':
            return 'desktopcomputer';
        case'ExtensionInput':
            return 'layers_fill';
        case 'Ask':
            return 'text_bubble';
        case 'Clipboard':
            return 'doc_on_clipboard';
        case 'CurrentDate':
            return 'calendar';
        default:
            return icon;
    }
}

const globals = ['DeviceDetails', 'ExtensionInput', 'CurrentDate', 'Ask', 'Clipboard'];

function navigateReference(event: MouseEvent, targetID: string) {
    // Keep modified link activations under the browser's normal control.
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const reference = event.currentTarget;
    if (!(reference instanceof HTMLElement)) return;
    event.preventDefault();
    const root = reference.closest('.sp-container');
    if (!root) return;

    // UUIDs identify actions inside a workflow. Separate previews may contain
    // the same workflow, so a document-wide fragment can select the wrong card.
    // Compare literal IDs without interpreting source strings as CSS selectors.
    const targets = Array.from(root.querySelectorAll<HTMLElement>('.card[id]')).filter(card =>
        card.id === targetID && card.closest('.sp-container') === root);
    if (targets.length !== 1) return;
    const target = targets[0];
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'center', inline: 'nearest'});
}

export function renderInlineRef(aggrandizements: Aggrandizement[], varName: string, type?: string, uuid?: string, prompt?: string) {
    let char = 'f_cursive';

    const variable = renderElement('a', {className: 'sp-variable-value external'});
    const targetID = uuid ? `action-${uuid}` : type === 'ExtensionInput' ? 'shortcut-input' : undefined;
    if (targetID) {
        variable.setAttribute('href', `#${targetID}`);
        variable.addEventListener('click', event => navigateReference(event, targetID));
    }

    const icon = renderElement('div', {className: 'sp-action-icon sp-variable-icon'});

    if (type) {
        switch (type) {
            case 'DeviceDetails':
                varName = 'Device Details';
                break;
            case 'ActionOutput':
                // OutputName is optional on the wire. Never stringify an absent label;
                // preserve any authored label, including an explicitly empty one.
                varName ??= 'Action Output';
                char = 'wand_stars';
                if (uuid) {
                    const attachmentAction = getActionByUUID(uuid)
                    if (attachmentAction?.icon) {
                        char = attachmentAction.icon;
                    }
                    if (attachmentAction?.background) {
                        icon.style.backgroundColor = attachmentAction?.background;
                        icon.style.color = 'white';
                    }
                }
                break;
            case 'ExtensionInput':
                varName = 'Shortcut Input';
                break;
            case 'CurrentDate':
                varName = 'Current Date';
                break;
            case 'Ask':
                varName = 'Ask Each Time';
                break;
            default:
                if (!varName) {
                    varName = type
                }
        }
        if (globals.includes(type)) {
            char = globalIcon(type);
        }
    }

    icon.appendChild(renderInlineIcon(char));

    if (char) {
        icon.classList.add(char);
    }
    if (prompt) {
        varName += `: "${prompt}"`;
    }
    if (aggrandizements) {
        varName += getAggrandizements(aggrandizements)
    }

    variable.append(icon, renderElement('div', {innerText: varName}));

    return variable;
}

export interface ContactValue {
    EntryType: Number
    SerializedEntry: object
}

const EmailAddressEntry = 2;
const PhoneNumberEntry = 1;

export function renderContactValue(value: object, entryType: Number): HTMLElement {
    let key: string
    switch (entryType) {
        case EmailAddressEntry:
            key = "link.contentkit.emailaddress";
            break;
        case PhoneNumberEntry:
            key = "link.contentkit.phonenumber";
            break;
    }

    // @ts-ignore
    return renderValue(value[key]);
}

export function toPercentage(value: number = 0) {
    return `${Math.floor(value * 100)}%`
}

export function capitalize(string: string) {
    return string.charAt(0).toUpperCase() + string.substring(1);
}
