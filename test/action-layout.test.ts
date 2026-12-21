import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {layoutActions} from '../src/action-layout.ts';

const definitions = JSON.parse(readFileSync('presentation/presentation.json', 'utf8')).actions;
const marker = (identifier: string, mode: number, id: string) => ({
    WFWorkflowActionIdentifier: `is.workflow.actions.${identifier}`,
    WFWorkflowActionParameters: {WFControlFlowMode: mode, GroupingIdentifier: id},
});
const action = (identifier = 'nothing') => ({WFWorkflowActionIdentifier: `is.workflow.actions.${identifier}`});

test('nested If, Menu and Repeat preserve every original marker and repeated action', () => {
    const workflow = [
        marker('conditional', 0, 'if'), marker('choosefrommenu', 0, 'menu'),
        marker('choosefrommenu', 1, 'menu'), marker('repeat.count', 0, 'repeat'),
        action(), action(), marker('repeat.count', 2, 'repeat'),
        marker('choosefrommenu', 1, 'menu'), action(), marker('choosefrommenu', 2, 'menu'),
        marker('conditional', 1, 'if'), action(), marker('conditional', 2, 'if'), action(),
    ];
    const before = JSON.stringify(workflow);
    const result = layoutActions(workflow, definitions);
    assert.equal(result.actionCount, 14);
    assert.deepEqual(result.placements.map(item => item.actionIndex), Array.from({length: 14}, (_, i) => i));
    assert.deepEqual(result.placements.map(item => item.depth), [0, 1, 1, 2, 3, 3, 2, 1, 2, 1, 0, 1, 0, 0]);
    assert.deepEqual(result.diagnostics, []);
    assert.equal(JSON.stringify(workflow), before);
});

test('orphan, crossing and missing end markers retain all actions and diagnose exact indices', () => {
    const result = layoutActions([
        marker('conditional', 2, 'orphan'), marker('conditional', 0, 'outer'),
        marker('repeat.each', 0, 'inner'), marker('conditional', 2, 'outer'), action(),
    ], definitions);
    assert.equal(result.placements.length, 5);
    assert.deepEqual(result.placements.map(item => item.depth), [0, 0, 1, 2, 2]);
    assert.deepEqual(result.diagnostics.map(item => [item.actionIndex, item.code]), [
        [0, 'unmatched-group-marker'], [3, 'unmatched-group-marker'],
        [1, 'unclosed-group'], [2, 'unclosed-group'],
    ]);
});

test('opaque actions cannot alter the hierarchy using similarly named parameter keys', () => {
    const opaque = marker('com.example.opaque', 0, 'opaque');
    const result = layoutActions([opaque, action(), action()], definitions);
    assert.deepEqual(result.placements.map(item => item.depth), [0, 0, 0]);
    assert.equal(result.actionCount, 3);
    assert.deepEqual(result.diagnostics, []);
});

test('invalid modes, duplicate active identities and repeat branches do not invent groups', () => {
    const result = layoutActions([
        marker('repeat.each', 0, 'r'), marker('repeat.each', 1, 'r'),
        marker('conditional', 0, 'r'), marker('repeat.each', 2, 'r'),
        marker('conditional', 0, ''), marker('conditional', 9, 'bad'), action(),
    ], definitions);
    assert.deepEqual(result.placements.map(item => item.depth), [0, 1, 1, 0, 0, 0, 0]);
    assert.deepEqual(result.diagnostics.map(item => item.code), [
        'unexpected-group-branch', 'duplicate-group-identifier', 'missing-group-identifier', 'invalid-control-flow-mode',
    ]);
});

test('a new layout is independent of an earlier unclosed group', () => {
    layoutActions([marker('conditional', 0, 'open')], definitions);
    assert.deepEqual(layoutActions([action()], definitions), {
        actionCount: 1, placements: [{actionIndex: 0, depth: 0, role: 'action'}], diagnostics: [],
    });
});
