// External action metadata lets hosts (such as Cherri) feed shared,
// machine-readable action knowledge into the generic fallback renderer
// without writing a custom renderer per action.

export interface ExternalActionMetadata {
    title?: string
    icon?: string
    color?: string
    background?: string
    description?: string
    // Optional map of Shortcut plist parameter keys to human-readable
    // parameter labels, derived from the host's shared action catalog.
    // Present parameters of unknown actions render with these labels
    // through the generic card instead of raw plist keys.
    params?: { [key: string]: string }
}

export interface ExternalMetadataMap {
    [identifier: string]: ExternalActionMetadata
}

// Action identifiers are data, including names such as __proto__.
let externalMetadata: ExternalMetadataMap = Object.create(null);
// A complete compiler catalog replaces only its own projected metadata.
// Explicit host metadata retains the original override contract.
let catalogMetadata: ExternalMetadataMap = Object.create(null);
type AppIntentDescriptor = Readonly<Record<string, string | boolean>>;
// Only a complete canonical catalog can supply descriptor identity. Keep this
// private snapshot separate from caller-mutable presentation metadata.
let catalogDescriptors = new Map<string, AppIntentDescriptor>();

function normalizeIdentifier(identifier: string): string {
    return identifier.toLowerCase().replace(/^is\.workflow\.actions\./, '');
}

export function registerActionMetadata(entries: ExternalMetadataMap | Array<[string, ExternalActionMetadata]>) {
    if (Array.isArray(entries)) {
        for (const [identifier, metadata] of entries) {
            externalMetadata[normalizeIdentifier(identifier)] = metadata;
        }
        return;
    }
    for (const identifier of Object.keys(entries)) {
        externalMetadata[normalizeIdentifier(identifier)] = entries[identifier];
    }
}

export function clearActionMetadata() {
    externalMetadata = Object.create(null);
    catalogMetadata = Object.create(null);
    catalogDescriptors = new Map();
}

export function hasExternalMetadata(identifier: string): boolean {
    const key = normalizeIdentifier(identifier);
    return Boolean(externalMetadata[key] ?? catalogMetadata[key]);
}

export function metadataFor(identifier: string): ActionDefinitionLike | null {
    const key = normalizeIdentifier(identifier);
    const metadata = externalMetadata[key] ?? catalogMetadata[key];
    if (!metadata) {
        return null;
    }
    return {
        title: metadata.title,
        icon: metadata.icon,
        color: metadata.color,
        background: metadata.background,
        params: metadata.params ?? {},
    };
}

export interface ActionDefinitionLike {
    title?: string
    icon?: string
    color?: string
    background?: string
    params?: { [key: string]: string }
}

/** The original Cherri --actions-json / actionCatalog version-2 wire format. */
export interface ActionCatalogMetadata {
    actionCount: number
    metadata: ExternalMetadataMap
    conflicts: Array<{identifier: string; field: 'title' | 'parameter'; key?: string}>
}

type CatalogRow = {
    identifier: string
    title?: string
    parameters: Array<{key: string; name: string}>
    descriptor?: AppIntentDescriptor
};

// A descriptor is a flat stored dictionary. Unknown fields, symbols,
// accessors, inherited fields and non-data instances cannot prove its shape.
function storedDescriptorFields(value: unknown): Record<string, unknown> | undefined {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    const fields: Record<string, unknown> = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
        if (typeof key !== 'string') return undefined;
        const property = Object.getOwnPropertyDescriptor(value, key);
        if (!property || !Object.prototype.hasOwnProperty.call(property, 'value') ||
            !property.enumerable) return undefined;
        fields[key] = property.value;
    }
    return fields;
}

function declaredAppIntentDescriptor(action: object): AppIntentDescriptor | undefined {
    const property = Object.getOwnPropertyDescriptor(action, 'appIntent');
    if (!property || !Object.prototype.hasOwnProperty.call(property, 'value')) return undefined;
    const facet = storedDescriptorFields(property.value);
    if (!facet) return undefined;
    const required = [
        ['name', 'Name'], ['bundleIdentifier', 'BundleIdentifier'],
        ['appIntentIdentifier', 'AppIntentIdentifier'],
    ];
    const allowed = [...required.map(([key]) => key), 'teamIdentifier', 'requiresAppInstallation'];
    if (Object.keys(facet).some(key => !allowed.includes(key))) return undefined;
    const descriptor: Record<string, string | boolean> = Object.create(null);
    for (const [key, wireKey] of required) {
        if (typeof facet[key] !== 'string') return undefined;
        descriptor[wireKey] = facet[key] as string;
    }
    // Preserve presence as well as value. In particular, omitted, false and
    // true installation requirements are three different original contracts.
    if (Object.prototype.hasOwnProperty.call(facet, 'teamIdentifier')) {
        if (typeof facet.teamIdentifier !== 'string') return undefined;
        descriptor.TeamIdentifier = facet.teamIdentifier;
    }
    if (Object.prototype.hasOwnProperty.call(facet, 'requiresAppInstallation')) {
        if (typeof facet.requiresAppInstallation !== 'boolean') return undefined;
        descriptor.ActionRequiresAppInstallation = facet.requiresAppInstallation;
    }
    return Object.freeze(descriptor);
}

function descriptorEquals(value: unknown, expected: AppIntentDescriptor): boolean {
    const fields = storedDescriptorFields(value);
    return !!fields && Object.keys(fields).length === Object.keys(expected).length &&
        Object.keys(expected).every(key => Object.prototype.hasOwnProperty.call(fields, key) &&
            fields[key] === expected[key]);
}

/** Internal card guard: exact declared outer identifier and full stored shape. */
export function isRegisteredAppIntentDescriptor(identifier: string, value: unknown): boolean {
    const expected = catalogDescriptors.get(identifier);
    return !!expected && descriptorEquals(value, expected);
}

function catalogRecord(value: unknown, path: string): Record<string, unknown> {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        throw new TypeError('Invalid Cherri action catalog: ' + path + ' must be an object.');
    }
    return value as Record<string, unknown>;
}

function catalogField(record: object, key: string, path: string): unknown {
    const property = Object.getOwnPropertyDescriptor(record, key);
    if (!property) return undefined;
    if (!Object.prototype.hasOwnProperty.call(property, 'value')) {
        throw new TypeError('Invalid Cherri action catalog: ' + path + ' must be stored data.');
    }
    return property.value;
}

function catalogText(value: unknown, path: string, optional = false): string | undefined {
    if (value === undefined && optional) return undefined;
    if (typeof value !== 'string' || (!optional && value.length === 0)) {
        throw new TypeError('Invalid Cherri action catalog: ' + path + ' must be text.');
    }
    return value;
}

/**
 * Project the canonical compiler catalog into the existing renderer metadata.
 * No identifiers, titles, labels, icons or runtime values are inferred.
 * Aliases sharing a wire identifier cannot select a title by catalog order.
 */
function projectActionCatalog(value: unknown): {
    projection: ActionCatalogMetadata; descriptors: Map<string, AppIntentDescriptor>
} {
    const catalog = catalogRecord(value, 'catalog');
    if (catalogField(catalog, 'ok', 'ok') !== true ||
        catalogField(catalog, 'version', 'version') !== '2') {
        throw new TypeError('Expected a successful Cherri action catalog version 2.');
    }
    const actions = catalogField(catalog, 'actions', 'actions');
    const count = catalogField(catalog, 'count', 'count');
    if (!Array.isArray(actions) || !Number.isSafeInteger(count) || count !== actions.length) {
        throw new TypeError('Invalid Cherri action catalog: count must match the complete actions array.');
    }
    const groups = new Map<string, CatalogRow[]>();
    for (let index = 0; index < actions.length; index++) {
        const path = 'actions[' + index + ']';
        const action = catalogRecord(catalogField(actions, String(index), path), path);
        catalogText(catalogField(action, 'name', path + '.name'), path + '.name');
        const identifier = catalogText(catalogField(action, 'shortcutIdentifier', path + '.shortcutIdentifier'),
            path + '.shortcutIdentifier')!;
        const title = catalogText(catalogField(action, 'title', path + '.title'), path + '.title', true);
        const parameters = catalogField(action, 'parameters', path + '.parameters');
        if (parameters !== undefined && !Array.isArray(parameters)) {
            throw new TypeError('Invalid Cherri action catalog: ' + path + '.parameters must be an array.');
        }
        const labels: CatalogRow['parameters'] = [];
        for (let offset = 0; offset < (parameters?.length ?? 0); offset++) {
            const at = path + '.parameters[' + offset + ']';
            const parameter = catalogRecord(catalogField(parameters!, String(offset), at), at);
            const name = catalogText(catalogField(parameter, 'name', at + '.name'), at + '.name')!;
            const key = catalogText(catalogField(parameter, 'key', at + '.key'), at + '.key', true);
            // A keyless language argument is not an emitted plist parameter.
            if (key) labels.push({key, name});
        }
        const key = normalizeIdentifier(identifier);
        if (!key) throw new TypeError('Invalid Cherri action catalog: empty normalized identifier.');
        const rows = groups.get(key) ?? [];
        rows.push({identifier, title: title || undefined, parameters: labels, descriptor: declaredAppIntentDescriptor(action)});
        groups.set(key, rows);
    }

    const metadata: ExternalMetadataMap = Object.create(null);
    const conflicts: ActionCatalogMetadata['conflicts'] = [];
    const descriptors = new Map<string, AppIntentDescriptor>();
    for (const identifier of [...groups.keys()].sort()) {
        const rows = groups.get(identifier)!;
        const entry: ExternalActionMetadata = {};
        const titles = new Set(rows.map(row => row.title));
        if (titles.size === 1 && rows[0].title !== undefined) entry.title = rows[0].title;
        else if (titles.size > 1) conflicts.push({identifier, field: 'title'});

        const labels = new Map<string, Set<string>>();
        for (const row of rows) for (const parameter of row.parameters) {
            const names = labels.get(parameter.key) ?? new Set<string>();
            names.add(parameter.name);
            labels.set(parameter.key, names);
        }
        const params: Record<string, string> = Object.create(null);
        for (const key of [...labels.keys()].sort()) {
            const names = labels.get(key)!;
            if (names.size === 1) params[key] = names.values().next().value!;
            else conflicts.push({identifier, field: 'parameter', key});
        }
        if (Object.keys(params).length) entry.params = params;
        // Keep the original raw-identifier fallback for wholly unknown entries.
        if (entry.title !== undefined || entry.params !== undefined) metadata[identifier] = entry;
        const descriptor = rows[0].descriptor;
        if (descriptor && rows.every(row => row.descriptor && descriptorEquals(row.descriptor, descriptor))) {
            // Catalog aliases must agree, but the source action must still use
            // an exact identifier declared by that catalog, not a normalized guess.
            for (const row of rows) descriptors.set(row.identifier, descriptor);
        }
    }
    return {projection: {actionCount: actions.length, metadata, conflicts}, descriptors};
}

/** Project title/parameter metadata without registering descriptor identity. */
export function actionMetadataFromCatalog(value: unknown): ActionCatalogMetadata {
    return projectActionCatalog(value).projection;
}

/** Validate the complete catalog before changing any registered metadata. */
export function registerActionCatalog(value: unknown): ActionCatalogMetadata {
    const {projection, descriptors} = projectActionCatalog(value);
    catalogMetadata = projection.metadata;
    catalogDescriptors = descriptors;
    return projection;
}
