import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {registerActionCatalog, actionMetadataFromCatalog, registerActionMetadata,
    clearActionMetadata, isRegisteredAppIntentDescriptor} from '../src/metadata.ts';

const bytes = readFileSync(new URL('./fixtures/cherri-catalog-674-20261206/catalog.original.json', import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '40bae346ab7046010dd13c1974e5950304a2ac6d5245e1d5bb3c2f1d5b28bc14');
const catalog = JSON.parse(bytes.toString('utf8'));
const manifest = JSON.parse(readFileSync(new URL('./fixtures/catalog-empty-values-20261206/manifest.json', import.meta.url), 'utf8'));
const rows = Object.values(manifest.cases).flatMap((c: any) => c.actions) as any[];
const first = rows[0];
const id = first.WFWorkflowActionIdentifier;
const wire = first.WFWorkflowActionParameters.AppIntentDescriptor;
const make = (actions: object[]) => ({ok: true, version: '2', count: actions.length, actions});
const source = catalog.actions.find((a: any) => a.shortcutIdentifier === id);

test('all forty original descriptors match only after complete catalog registration and remain exact', () => {
    clearActionMetadata();
    const before = JSON.stringify({catalog, rows});
    assert.equal(rows.length, 40);
    for (const a of rows) assert.equal(isRegisteredAppIntentDescriptor(a.WFWorkflowActionIdentifier,
        a.WFWorkflowActionParameters.AppIntentDescriptor), false);
    registerActionCatalog(catalog);
    for (const a of rows) assert.equal(isRegisteredAppIntentDescriptor(a.WFWorkflowActionIdentifier,
        a.WFWorkflowActionParameters.AppIntentDescriptor), true, a.WFWorkflowActionIdentifier);
    assert.equal(JSON.stringify({catalog, rows}), before);
});

test('unknown outer identifiers and normalized lookalikes never compact a declared descriptor', () => {
    clearActionMetadata(); registerActionCatalog(catalog);
    for (const name of [id.toUpperCase(), 'is.workflow.actions.' + id, id + '.unknown', '__proto__']) {
        assert.equal(isRegisteredAppIntentDescriptor(name, wire), false, name);
    }
    const other = rows[1].WFWorkflowActionParameters.AppIntentDescriptor;
    assert.equal(isRegisteredAppIntentDescriptor(id, other), false);
});

test('every missing, additional, altered and mistyped original descriptor field remains visible', () => {
    clearActionMetadata(); registerActionCatalog(catalog);
    for (const key of Object.keys(wire)) {
        const missing = {...wire}; delete missing[key];
        assert.equal(isRegisteredAppIntentDescriptor(id, missing), false, 'missing ' + key);
        for (const value of ['', false, 0, null, ['future'], {future: 1}, wire[key] + '-changed']) {
            assert.equal(isRegisteredAppIntentDescriptor(id, {...wire, [key]: value}), false, key);
        }
    }
    for (const extra of [{Future: false}, {ActionRequiresAppInstallation: false}, {ActionRequiresAppInstallation: true}]) {
        assert.equal(isRegisteredAppIntentDescriptor(id, {...wire, ...extra}), false);
    }
    assert.equal(isRegisteredAppIntentDescriptor(id, Object.assign(Object.create(null), wire)), true);
});

test('descriptor accessors, inherited data, symbols and hidden fields are never consumed or hidden', () => {
    clearActionMetadata(); registerActionCatalog(catalog);
    let reads = 0;
    const getter = {...wire};
    Object.defineProperty(getter, 'Name', {enumerable: true, get() {reads++; throw Error('getter');}});
    const symbol = {...wire, [Symbol('Future')]: 'retained'};
    const hidden = Object.defineProperty({...wire}, 'Future', {enumerable: false, value: 1});
    const inherited = Object.assign(Object.create({Future: true}), wire);
    for (const value of [getter, symbol, hidden, inherited, [], null, new Map(Object.entries(wire))]) {
        assert.equal(isRegisteredAppIntentDescriptor(id, value), false);
    }
    assert.equal(reads, 0);
});

test('optional false, true and absent installation contracts remain distinct in both directions', () => {
    clearActionMetadata();
    for (const state of [undefined, false, true]) {
        const appIntent = {...source.appIntent};
        delete appIntent.requiresAppInstallation;
        if (state !== undefined) appIntent.requiresAppInstallation = state;
        registerActionCatalog(make([{...source, appIntent}]));
        for (const actual of [undefined, false, true]) {
            const descriptor = {...wire};
            if (actual !== undefined) descriptor.ActionRequiresAppInstallation = actual;
            assert.equal(isRegisteredAppIntentDescriptor(id, descriptor), state === actual);
        }
    }
});

test('alias disagreement or absent descriptor prevents compaction independent of catalog order', () => {
    for (const alias of [
        {...source, name: 'syntheticAlias', appIntent: {...source.appIntent, name: 'Other'}},
        {...source, name: 'syntheticAlias', appIntent: undefined},
        {...source, name: 'syntheticAlias', appIntent: {...source.appIntent, Future: false}},
    ]) for (const actions of [[source, alias], [alias, source]]) {
        clearActionMetadata(); registerActionCatalog(make(actions));
        assert.equal(isRegisteredAppIntentDescriptor(id, wire), false);
    }
    registerActionCatalog(make([source, {...source, name: 'syntheticAlias'}]));
    assert.equal(isRegisteredAppIntentDescriptor(id, wire), true);
});

test('descriptor snapshots cannot be broadened through caller mutation or presentation metadata', () => {
    clearActionMetadata();
    const mutable = JSON.parse(JSON.stringify(source));
    const result = registerActionCatalog(make([mutable]));
    mutable.appIntent.name = 'Changed';
    result.metadata[id.toLowerCase()].title = 'Changed title';
    registerActionMetadata({[id]: {title: 'Host override'}});
    assert.equal(isRegisteredAppIntentDescriptor(id, wire), true);
    assert.equal(isRegisteredAppIntentDescriptor(id, {...wire, Name: 'Changed'}), false);
    clearActionMetadata();
    registerActionMetadata({[id]: {title: 'Host only'}});
    actionMetadataFromCatalog(catalog);
    assert.equal(isRegisteredAppIntentDescriptor(id, wire), false);
});

test('catalog replacement and clearing retire descriptors while invalid publication is atomic', () => {
    clearActionMetadata(); registerActionCatalog(catalog);
    assert.throws(() => registerActionCatalog({...make([source]), count: 2}), TypeError);
    assert.equal(isRegisteredAppIntentDescriptor(id, wire), true);
    registerActionCatalog(make([]));
    assert.equal(isRegisteredAppIntentDescriptor(id, wire), false);
    registerActionCatalog(catalog); clearActionMetadata();
    assert.equal(isRegisteredAppIntentDescriptor(id, wire), false);
});

test('malformed optional catalog facets preserve presentation without compacting stored data', () => {
    let reads = 0;
    const accessor = {...source};
    Object.defineProperty(accessor, 'appIntent', {get() {reads++; throw Error('getter');}});
    const getterFacet = {...source.appIntent};
    Object.defineProperty(getterFacet, 'name', {enumerable: true, get() {reads++; throw Error('getter');}});
    for (const action of [
        accessor, {...source, appIntent: getterFacet}, {...source, appIntent: null},
        {...source, appIntent: {...source.appIntent, teamIdentifier: 0}},
        {...source, appIntent: {...source.appIntent, requiresAppInstallation: 'false'}},
        {...source, appIntent: Object.assign(Object.create({Future: true}), source.appIntent)},
    ]) {
        clearActionMetadata();
        const projection = registerActionCatalog(make([action]));
        assert.equal(projection.metadata[id.toLowerCase()].title, source.title);
        assert.equal(isRegisteredAppIntentDescriptor(id, wire), false);
    }
    assert.equal(reads, 0);
});
