import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {actionMetadataFromCatalog, registerActionCatalog, registerActionMetadata,
    clearActionMetadata, metadataFor} from '../src/metadata.ts';

const bytes = readFileSync(new URL('./fixtures/cherri-catalog-674-20261206/catalog.original.json', import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '40bae346ab7046010dd13c1974e5950304a2ac6d5245e1d5bb3c2f1d5b28bc14');
const original = JSON.parse(bytes.toString('utf8'));
const catalog = (...actions: object[]) => ({ok: true, version: '2', count: actions.length, actions});
const action = (changes: object = {}) => ({
    name: 'syntheticAction', shortcutIdentifier: 'example.synthetic', title: 'Synthetic action', ...changes,
});

test('the complete retained674 catalog projects without changing any original field', () => {
    const before = JSON.stringify(original);
    const result = actionMetadataFromCatalog(original);
    assert.equal(result.actionCount, 674);
    assert.equal(Object.getPrototypeOf(result.metadata), null);
    assert.equal(JSON.stringify(original), before);
    for (const bundle of ['com.apple.shortcuts', 'com.apple.freeform', 'com.apple.Preview']) {
        const entries = original.actions.filter(a => a.appIntent?.bundleIdentifier === bundle);
        assert.equal(entries.length, bundle === 'com.apple.shortcuts' ? 13 : bundle === 'com.apple.freeform' ? 16 : 17);
        for (const entry of entries) {
            const metadata = result.metadata[entry.shortcutIdentifier.toLowerCase()];
            assert.equal(metadata.title, entry.title, entry.name);
            for (const parameter of entry.parameters ?? []) if (parameter.key) {
                assert.equal(metadata.params[parameter.key], parameter.name, entry.name + '.' + parameter.key);
            }
            assert.equal(metadata.icon, undefined);
            assert.equal(metadata.background, undefined);
        }
    }
    assert.equal(result.metadata['com.apple.shortcuts.StopWorkflowAction'.toLowerCase()].params.runningContextIdentifier, 'context');
    assert.equal(result.metadata['com.apple.shortcuts.DeleteWorkflowAction'.toLowerCase()].params.entities, 'shortcuts');
});

test('actual conflicting aliases retain only common titles and unambiguous parameter labels', () => {
    const result = actionMetadataFromCatalog(original);
    assert.equal(result.metadata['base64encode']?.title, undefined);
    assert.equal(result.metadata['base64encode']?.params?.WFInput, undefined);
    assert.ok(result.conflicts.some(c => c.identifier === 'base64encode' && c.field === 'parameter' && c.key === 'WFInput'));
    assert.equal(result.metadata['format.date']?.title, undefined);
    assert.equal(result.metadata['format.date']?.params?.WFDate, undefined);
    assert.equal(result.metadata['addmusictoupnext'].title, 'Play Next');
    assert.deepEqual(actionMetadataFromCatalog({...original, actions: [...original.actions].reverse()}), result);
});

test('registration consumes the canonical catalog through original identifier normalization', () => {
    clearActionMetadata();
    const result = registerActionCatalog(original);
    assert.equal(result.actionCount, 674);
    assert.equal(metadataFor('com.apple.Preview.ResizeIntent')?.title, 'Resize Preview Documents');
    assert.equal(metadataFor('COM.APPLE.PREVIEW.RESIZEINTENT')?.params?.width, 'width');
    assert.equal(metadataFor('is.workflow.actions.text.changecase')?.title, undefined);
    assert.equal(metadataFor('example.unknown'), null);
});

test('invalid or partial catalogs cannot publish a valid prefix or replace existing metadata', () => {
    clearActionMetadata();
    registerActionMetadata({'example.synthetic': {title: 'Existing', params: {Original: 'original'}}});
    const before = metadataFor('example.synthetic');
    const invalid = [
        null, {ok: false, version: '2', count: 1, actions: [action()]},
        {...catalog(action()), version: '1'}, {...catalog(action()), count: 2},
        {...catalog(action()), actions: null},
        catalog(action(), action({name: ''})),
        catalog(action(), action({shortcutIdentifier: 2})),
        catalog(action(), action({title: 3})),
        catalog(action(), action({parameters: null})),
        catalog(action(), action({parameters: [{name: 'value', key: false}]})),
        catalog(action(), action({parameters: [{name: '', key: 'WireKey'}]})),
    ];
    for (const value of invalid) {
        assert.throws(() => registerActionCatalog(value), TypeError);
        assert.deepEqual(metadataFor('example.synthetic'), before);
    }
});

test('catalog data accessors and sparse entries are refused without evaluating getters', () => {
    let reads = 0;
    const withGetter = (object: object, key: string) => Object.defineProperty(object, key, {
        enumerable: true, get() { reads++; throw Error('must not evaluate'); },
    });
    for (const value of [
        withGetter(catalog(action()), 'actions'),
        catalog(withGetter(action(), 'title')),
        catalog(action({parameters: [withGetter({name: 'value'}, 'key')]})),
        {ok: true, version: '2', count: 1, actions: new Array(1)},
    ]) assert.throws(() => actionMetadataFromCatalog(value), TypeError);
    assert.equal(reads, 0);
});

test('prototype names, source case and literal RTL labels remain data', () => {
    const result = registerActionCatalog(catalog(action({
        shortcutIdentifier: '__proto__', title: '<b>עברית 🙂</b>',
        parameters: [{name: 'constructor <&>', key: '__proto__'}, {name: 'plain', key: 'constructor'}],
        icon: 'unverified', background: 'unverified',
    })));
    assert.equal(Object.getPrototypeOf(result.metadata), null);
    assert.equal(Object.getPrototypeOf(result.metadata['__proto__'].params!), null);
    assert.equal(metadataFor('__proto__')?.title, '<b>עברית 🙂</b>');
    assert.equal(metadataFor('__proto__')?.params?.['__proto__'], 'constructor <&>');
    assert.equal(metadataFor('__proto__')?.icon, undefined);
    assert.equal(metadataFor('__proto__')?.background, undefined);
    assert.equal(({} as any).plain, undefined);
});

test('missing titles or keyless language arguments never manufacture presentation fields', () => {
    const result = actionMetadataFromCatalog(catalog(
        action({title: undefined, parameters: [{name: 'sourceOnly'}, {name: 'value', key: 'WireKey'}]}),
        action({name: 'alias', title: 'Specific alias', parameters: [{name: 'value', key: 'WireKey'}]}),
        action({name: 'unknown', shortcutIdentifier: 'example.unknown', title: undefined}),
    ));
    assert.equal(result.metadata['example.synthetic'].title, undefined);
    assert.deepEqual({...result.metadata['example.synthetic'].params}, {WireKey: 'value'});
    assert.equal(result.metadata['example.unknown'], undefined);
    assert.deepEqual(result.conflicts, [{identifier: 'example.synthetic', field: 'title'}]);
});

test('catalog replacement removes stale and conflicted entries while explicit host overrides remain', () => {
    clearActionMetadata();
    registerActionCatalog(catalog(action({title: 'Former title'})));
    assert.equal(metadataFor('example.synthetic')?.title, 'Former title');
    registerActionCatalog(catalog(action({title: 'One'}), action({name: 'alias', title: 'Another'})));
    assert.equal(metadataFor('example.synthetic'), null);
    registerActionCatalog(catalog(action({title: 'Current'})));
    registerActionMetadata({'example.synthetic': {title: 'Explicit host override'}});
    registerActionCatalog(catalog(action({shortcutIdentifier: 'example.replacement', title: 'Replacement'})));
    assert.equal(metadataFor('example.synthetic')?.title, 'Explicit host override');
    assert.equal(metadataFor('example.replacement')?.title, 'Replacement');
    clearActionMetadata();
    assert.equal(metadataFor('example.synthetic'), null);
    assert.equal(metadataFor('example.replacement'), null);
});
