import {parse} from '@plist/plist';
import type {ShortcutData} from '~/main';

/** Serialized UTF-8 JSON/plist, plist bytes, or an already decoded document. */
export type ShortcutInput = string | ShortcutData | ArrayBuffer | ArrayBufferView;

const numericCharacterReference = /&#(?:x([0-9a-fA-F]+)|([0-9]+));/g;

// @plist/xml.parse leaves numeric character references such as &#xA; undecoded.
function decodeCharacterReferences(value: unknown): unknown {
    if (typeof value === 'string') {
        return value.replace(numericCharacterReference, (_reference: string, hexCode?: string, decimalCode?: string): string =>
            String.fromCodePoint(hexCode ? parseInt(hexCode, 16) : Number(decimalCode))
        );
    }
    if (Array.isArray(value)) {
        return value.map(decodeCharacterReferences);
    }
    if (value !== null && Object.getPrototypeOf(value) === Object.prototype) {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, decodeCharacterReferences(entry)])
        );
    }
    return value;
}

const decoder = new TextDecoder('utf-8');
const bufferLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength')!.get!;

/** Copy only the supplied byte range into a local, ordinary ArrayBuffer. */
function inputBuffer(input: unknown): ArrayBuffer | undefined {
    if (ArrayBuffer.isView(input)) {
        return new Uint8Array(new Uint8Array(input.buffer, input.byteOffset, input.byteLength)).buffer;
    }
    // instanceof rejects genuine ArrayBuffers from an iframe. The native getter
    // performs the buffer brand check without trusting a user-controlled tag.
    let length: number;
    try {
        length = bufferLength.call(input);
    } catch {
        return undefined;
    }
    return new Uint8Array(new Uint8Array(input as ArrayBuffer, 0, length)).buffer;
}

function deserialize(input: string | ArrayBuffer): unknown {
    if (typeof input !== 'string') {
        const header = new Uint8Array(input, 0, Math.min(input.byteLength, 8));
        // Keep binary content as bytes for the original parser. A text decoding
        // round trip corrupts binary data, Unicode strings, dates and offsets.
        if (decoder.decode(header) === 'bplist00') return parse(input);
    }
    try {
        return JSON.parse(typeof input === 'string' ? input : decoder.decode(input));
    } catch {
        // Preserve the original plist parser, its supported formats and errors.
        return decodeCharacterReferences(parse(input));
    }
}

function isDocument(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object'
        && Object.prototype.toString.call(value) === '[object Object]';
}

/** Decode and check the minimum renderable shape before replacing a document. */
export function decodeShortcutInput(input: ShortcutInput): ShortcutData {
    const buffer = typeof input === 'string' ? undefined : inputBuffer(input);
    const value: unknown = typeof input === 'string' ? deserialize(input)
        : buffer !== undefined ? deserialize(buffer) : input;
    if (!isDocument(value)) {
        throw new TypeError('Shortcut input must decode to a document object. Use loadFile() for Blob or File inputs.');
    }
    const actions = value.WFWorkflowActions;
    if (actions !== undefined) {
        if (!Array.isArray(actions)) {
            throw new TypeError('Shortcut WFWorkflowActions must be an array when present.');
        }
        for (let index = 0; index < actions.length; index++) {
            const action = actions[index];
            if (!isDocument(action) || typeof action.WFWorkflowActionIdentifier !== 'string') {
                throw new TypeError('Shortcut action at index ' + index + ' must have a string WFWorkflowActionIdentifier.');
            }
        }
    }
    // Do not normalize parameter/metadata values or clone an existing document.
    // Unknown identifiers, malformed group markers and opaque values belong to
    // the existing renderer and its presentation diagnostics.
    return value as ShortcutData;
}
