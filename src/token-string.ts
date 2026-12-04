export type TokenStringSegment = {text: string} | {attachment: Record<string, unknown>};

function record(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isReferenceAttachment(value: unknown): value is Record<string, unknown> {
    if (!record(value) || typeof value.Type !== 'string') return false;
    const scalarKeys = ['Type', 'OutputName', 'OutputUUID', 'Variable', 'VariableName', 'PropertyName', 'Prompt', 'UUID'];
    for (const [key, item] of Object.entries(value)) {
        if (key === 'Aggrandizements') {
            if (!Array.isArray(item) || !item.every(isPresentedAggrandizement)) return false;
        } else if (!scalarKeys.includes(key) || typeof item !== 'string') {
            return false;
        }
    }
    return true;
}

/** Recognize a complete direct reference without discarding unknown wire fields. */
export function isReferenceEnvelope(value: unknown): value is Record<string, unknown> & {Value: Record<string, unknown>} {
    return record(value) && Object.prototype.hasOwnProperty.call(value, 'Value') &&
        Object.keys(value).every(key => key === 'Value' || key === 'WFSerializationType') &&
        (value.WFSerializationType === undefined || value.WFSerializationType === 'WFTextTokenAttachment' ||
            value.WFSerializationType === 'WFVariableAttachment') &&
        isReferenceAttachment(value.Value);
}

function isPresentedAggrandizement(value: unknown): boolean {
    if (!record(value) || typeof value.Type !== 'string') return false;
    const fields: Record<string, string> = {
        WFDictionaryValueVariableAggrandizement: 'DictionaryKey',
        WFPropertyVariableAggrandizement: 'PropertyName',
        WFCoercionVariableAggrandizement: 'CoercionItemClass',
    };
    const field = fields[value.Type];
    return !!field && typeof value[field] === 'string' &&
        Object.keys(value).every(key => key === 'Type' || key === field);
}

function boundary(text: string, offset: number): boolean {
    if (offset <= 0 || offset >= text.length) return true;
    const before = text.charCodeAt(offset - 1);
    const after = text.charCodeAt(offset);
    return !(before >= 0xD800 && before <= 0xDBFF && after >= 0xDC00 && after <= 0xDFFF);
}

/** Decode only proven WFTextTokenString ranges. Null means show the full value. */
export function tokenStringSegments(value: unknown): TokenStringSegment[] | null {
    if (!record(value) || Object.keys(value).some(key => key !== 'Value' && key !== 'WFSerializationType')) return null;
    if (value.WFSerializationType !== undefined && value.WFSerializationType !== 'WFTextTokenString') return null;
    const payload = value.Value;
    if (!record(payload) || typeof payload.string !== 'string' || !record(payload.attachmentsByRange)) return null;
    if (Object.keys(payload).some(key => key !== 'string' && key !== 'attachmentsByRange')) return null;
    const text = payload.string;
    const ranges: Array<{start: number; end: number; attachment: Record<string, unknown>}> = [];
    for (const [key, attachment] of Object.entries(payload.attachmentsByRange)) {
        const match = /^\{\s*(\d+),\s*(\d+)\s*\}$/.exec(key);
        // Unknown fields or shapes must remain visible, not silently discarded.
        if (!match || !isReferenceAttachment(attachment)) return null;
        const start = Number(match[1]);
        const length = Number(match[2]);
        const end = start + length;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) || length <= 0 || end > text.length) return null;
        if (!boundary(text, start) || !boundary(text, end) || text.slice(start, end) !== '\uFFFC') return null;
        ranges.push({start, end, attachment});
    }
    ranges.sort((a, b) => a.start - b.start);
    const segments: TokenStringSegment[] = [];
    let offset = 0;
    for (const range of ranges) {
        if (range.start < offset) return null;
        if (range.start > offset) segments.push({text: text.slice(offset, range.start)});
        segments.push({attachment: range.attachment});
        offset = range.end;
    }
    if (offset < text.length || !segments.length) segments.push({text: text.slice(offset)});
    return segments;
}
