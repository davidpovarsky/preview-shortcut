import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {presentationJSON, presentationReceiptJSON} from '../scripts/export-presentation.mjs';
import test from 'node:test';
import {actionHeaderPresentation} from '../src/presentation.ts';

test('the exported manifest and receipt match the canonical web definitions', () => {
    const data = presentationJSON;
    const manifest = JSON.parse(data);
    const receipt = JSON.parse(presentationReceiptJSON);
    assert.equal(data, readFileSync('presentation/presentation.json', 'utf8').replaceAll('\r\n', '\n'));
    assert.equal(presentationReceiptJSON, readFileSync('presentation/presentation-receipt.json', 'utf8').replaceAll('\r\n', '\n'));
    assert.equal(receipt.actionDescriptors, Object.keys(manifest.actions).length);
    assert.equal(receipt.sha256, createHash('sha256').update(data).digest('hex'));
    assert.deepEqual(manifest.defaultHeader, JSON.parse(JSON.stringify(actionHeaderPresentation({}))));
    assert.deepEqual(manifest.actions.gettext, actionHeaderPresentation({
            title: 'Text', icon: 'icon-text_alignleft', background: manifest.colors.Yellow,
    }));
    assert.deepEqual(manifest.actions.conditional.layout,
            {kind: 'group', start: 'If', middle: 'Otherwise', end: 'End If'});
    for (const identifier of ['repeat.count', 'repeat.each', 'choosefrommenu']) {
            assert.equal(manifest.actions[identifier].layout.kind, 'group');
            assert.ok(manifest.actions[identifier].layout.end);
    }
});
