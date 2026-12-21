import {isReferenceAttachment} from "~/token-string";

export interface DictionaryRowPresentation {
    hasKey: boolean;
    key?: unknown;
    type: string;
    value: unknown;
    raw: boolean;
    children?: unknown[];
}

// The field kinds already used by the original dictionary renderer.
const itemTypes: Record<number, string> = {
    0: 'Text', 3: 'Number', 2: 'Array', 1: 'Dictionary', 4: 'Boolean',
};

function record(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function onlyKeys(value: Record<string, unknown>, keys: string[]): boolean {
    return Object.keys(value).every(key => keys.includes(key));
}

function envelope(value: unknown, serialization: string): value is Record<string, unknown> {
    return record(value) && value.WFSerializationType === serialization &&
        Object.prototype.hasOwnProperty.call(value, 'Value') &&
        onlyKeys(value, ['Value', 'WFSerializationType']);
}

function dictionaryChildren(value: unknown): unknown[] | undefined {
    if (!envelope(value, 'WFDictionaryFieldValue')) return undefined;
    let payload = value.Value;
    // The canonical encoder uses one wrapper; Legacy also emits two.
    if (envelope(payload, 'WFDictionaryFieldValue')) payload = payload.Value;
    if (!record(payload) || !onlyKeys(payload, ['WFDictionaryFieldValueItems'])) return undefined;
    return Array.isArray(payload.WFDictionaryFieldValueItems) ? payload.WFDictionaryFieldValueItems : undefined;
}

function richValue(value: unknown): boolean {
    return (envelope(value, 'WFTextTokenAttachment') && isReferenceAttachment(value.Value)) ||
        (envelope(value, 'WFTextTokenString') && record(value.Value) && typeof value.Value.string === 'string');
}

/** Project a proven field shape only. Opaque fields stay with their full row/value. */
export function dictionaryRowPresentation(item: unknown): DictionaryRowPresentation {
    const hasKey = record(item) && Object.prototype.hasOwnProperty.call(item, 'WFKey');
    const key = hasKey ? item.WFKey : undefined;
    const knownKey = !hasKey || (typeof key === 'string' && key.length > 0) || richValue(key);
    const fallback: DictionaryRowPresentation = {
        hasKey: hasKey && knownKey, key, type: typeof item, value: item, raw: true,
    };
    // An opaque key must not enter the generic value renderer's container path.
    // Its complete key and value remain visible together in the raw row.
    if (!knownKey || !record(item) || !onlyKeys(item, ['WFKey', 'WFItemType', 'WFValue']) ||
        !Object.prototype.hasOwnProperty.call(item, 'WFValue') ||
        typeof item.WFItemType !== 'number' || !Object.prototype.hasOwnProperty.call(itemTypes, item.WFItemType)) {
        return fallback;
    }

    const row = {...fallback, type: itemTypes[item.WFItemType], value: item.WFValue};
    const value = item.WFValue;
    if (row.type === 'Dictionary') {
        const children = dictionaryChildren(value);
        if (children !== undefined) return {...row, raw: false, children};
    }
    if (row.type === 'Array' && envelope(value, 'WFArrayParameterState') && Array.isArray(value.Value)) {
        return {...row, raw: false, children: value.Value};
    }
    if (row.type === 'Boolean' && envelope(value, 'WFNumberSubstitutableState') && typeof value.Value === 'boolean') {
        return {...row, raw: false, value: value.Value};
    }

    // A typed Dictionary/Array field can hold an attachment instead of children.
    // Delegate its reference/range validation and display to the existing value renderer.
    if (richValue(value)) {
        return {...row, raw: false};
    }
    if (row.type !== 'Dictionary' && row.type !== 'Array' &&
        ((typeof value === 'string' && value.length > 0) || typeof value === 'number' || typeof value === 'boolean')) {
        return {...row, raw: false};
    }
    return row;
}
