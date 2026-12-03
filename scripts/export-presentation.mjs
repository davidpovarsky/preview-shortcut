import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {registerHooks, stripTypeScriptTypes} from 'node:module';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const source = new URL('../src/', import.meta.url);
// Action render callbacks close over the renderer. The browser entry point
// only supplies its logging flag and would otherwise load CSS and window.
registerHooks({
    resolve(specifier, context, next) {
        if (specifier === '~/main') {
            return {url: 'data:text/javascript,export const dev = false', shortCircuit: true};
        }
        if (specifier.startsWith('~/')) {
            return {url: new URL(specifier.slice(2) + '.ts', source).href, shortCircuit: true};
        }
        return next(specifier, context);
    },
    load(url, context, next) {
        if (url.startsWith(source.href) && url.endsWith('.ts')) {
            const source = readFileSync(fileURLToPath(url), 'utf8');
            return {format: 'module', source: stripTypeScriptTypes(source, {mode: 'transform'}), shortCircuit: true};
        }
        return next(url, context);
    },
});

const {actions} = await import('../src/actions.ts');
const {actionHeaderPresentation} = await import('../src/presentation.ts');
const {volatileParameterKeys} = await import('../src/generic-card.ts');
const {Colors} = await import('../src/colors.ts');
const sort = (entries) => Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const manifest = {
    version: 1,
    defaultHeader: actionHeaderPresentation({}),
    colors: sort(Colors),
    structuralParameterKeys: [...volatileParameterKeys].sort(),
    actions: sort(Object.fromEntries(Object.entries(actions).map(([id, definition]) => [id, {
        ...actionHeaderPresentation(definition),
        parameters: definition.params && sort(definition.params),
        layout: definition.layout,
    }]))),
};
export const presentationJSON = json(manifest);
export const presentationReceiptJSON = json({
    schemaVersion: manifest.version,
    sha256: createHash('sha256').update(presentationJSON).digest('hex'),
    actionDescriptors: Object.keys(manifest.actions).length,
    groupTemplates: Object.values(manifest.actions).filter(action => action.layout).length,
});

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const output = resolve(process.argv[2] ?? 'presentation');
    mkdirSync(output, {recursive: true});
    writeFileSync(resolve(output, 'presentation.json'), presentationJSON);
    writeFileSync(resolve(output, 'presentation-receipt.json'), presentationReceiptJSON);
}
