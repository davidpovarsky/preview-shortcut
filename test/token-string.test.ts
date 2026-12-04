import assert from 'node:assert/strict';
import test from 'node:test';
import {isReferenceAttachment, isReferenceEnvelope, tokenStringSegments} from '../src/token-string.ts';

const wire = (string: string, attachmentsByRange: object) => ({
    WFSerializationType: 'WFTextTokenString', Value: {string, attachmentsByRange},
});
const first = {Type: 'Variable', VariableName: 'first'};
const second = {Type: 'Variable', VariableName: 'second'};

test('Hebrew and emoji use UTF16 offsets, independent of attachment insertion order', () => {
    const input = wire('אב😀 \uFFFC + \uFFFC סוף', {'{9, 1}': second, '{5, 1}': first});
    const before = JSON.stringify(input);
    assert.deepEqual(tokenStringSegments(input), [
        {text: 'אב😀 '}, {attachment: first}, {text: ' + '}, {attachment: second}, {text: ' סוף'},
    ]);
    assert.equal(JSON.stringify(input), before);
});

test('literal object replacement characters without a declared attachment remain literal', () => {
    assert.deepEqual(tokenStringSegments(wire('\uFFFC literal \uFFFC', {'{10, 1}': first})), [
        {text: '\uFFFC literal '}, {attachment: first},
    ]);
});

test('invalid ranges and surrogate splits fall back without losing any wire data', () => {
    for (const ranges of [
        {'{1, 1}': first}, {'{0, 2}': first}, {'{3, 2}': first}, {'{30, 1}': first},
        {'{3, 0}': first}, {'{3, 1}': first, '{3,1}': second}, {'not a range': first},
    ]) assert.equal(tokenStringSegments(wire('😀 \uFFFC', ranges)), null);
});

test('unknown wrapper, payload and attachment fields remain available for the full-value fallback', () => {
    assert.equal(tokenStringSegments({...wire('\uFFFC', {'{0,1}': first}), Opaque: 42}), null);
    const extraPayload = wire('\uFFFC', {'{0,1}': first});
    Object.assign(extraPayload.Value, {Opaque: {UUID: 'keep'}});
    assert.equal(tokenStringSegments(extraPayload), null);
    assert.equal(tokenStringSegments(wire('\uFFFC', {'{0,1}': {...first, Opaque: [1, 2]}})), null);
});

test('plain token strings preserve empty text and HTML-looking text literally', () => {
    assert.deepEqual(tokenStringSegments(wire('', {})), [{text: ''}]);
    assert.deepEqual(tokenStringSegments(wire('<b>&amp;</b>', {})), [{text: '<b>&amp;</b>'}]);
});

test('malformed references and unsupported property metadata use the full-value fallback', () => {
    for (const attachment of [
        {...first, OutputUUID: {Opaque: 'keep'}}, {...first, Aggrandizements: 'invalid'},
        {...first, Aggrandizements: [{Type: 'Unknown', PropertyName: 'keep'}]},
        {...first, Aggrandizements: [{Type: 'WFPropertyVariableAggrandizement', PropertyName: 'name', Opaque: true}]},
    ]) {
        assert.equal(isReferenceAttachment(attachment), false);
        assert.equal(tokenStringSegments(wire('\uFFFC', {'{0,1}': attachment})), null);
    }
    assert.equal(isReferenceAttachment({...first, Aggrandizements: [
        {Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: 'outer'},
        {Type: 'WFDictionaryValueVariableAggrandizement', DictionaryKey: 'inner'},
        {Type: 'WFCoercionVariableAggrandizement', CoercionItemClass: 'WFStringContentItem'},
    ]}), true);
});

test('complete known and Legacy reference envelopes preserve their original identity', () => {
    for (const value of [
        {Value: first},
        {WFSerializationType: 'WFTextTokenAttachment', Value: first},
        {WFSerializationType: 'WFVariableAttachment', Value: first},
    ]) {
        const before = JSON.stringify(value);
        assert.equal(isReferenceEnvelope(value), true);
        assert.equal(value.Value, first);
        assert.equal(JSON.stringify(value), before);
    }
});

test('unknown malformed and extended reference envelopes remain whole for raw display', () => {
    const inherited = Object.create({Value: first});
    assert.equal(isReferenceEnvelope(inherited), false);
    for (const value of [
        null, [], first, {WFSerializationType: 'WFVariableAttachment'},
        {WFSerializationType: 'FutureSerialization', Value: first},
        {WFSerializationType: 'WFTextTokenString', Value: first},
        {WFSerializationType: null, Value: first},
        {WFSerializationType: 'WFVariableAttachment', Value: {string: 'literal'}},
        {WFSerializationType: 'WFVariableAttachment', Value: [first]},
        {WFSerializationType: 'WFVariableAttachment', Value: {...first, Opaque: {keep: false}}},
        {WFSerializationType: 'WFVariableAttachment', Value: first, Opaque: {keep: 0}},
        {WFSerializationType: 'WFVariableAttachment', Value: {...first, Aggrandizements: [{Type: 'FutureAggrandizement'}]}},
    ]) {
        const before = JSON.stringify(value);
        assert.equal(isReferenceEnvelope(value), false);
        assert.equal(JSON.stringify(value), before);
    }
});
