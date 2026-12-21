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

type CatalogRow = {title?: string; parameters: Array<{key: string; name: string}>};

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
export function actionMetadataFromCatalog(value: unknown): ActionCatalogMetadata {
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
        rows.push({title: title || undefined, parameters: labels});
        groups.set(key, rows);
    }

    const metadata: ExternalMetadataMap = Object.create(null);
    const conflicts: ActionCatalogMetadata['conflicts'] = [];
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
    }
    return {actionCount: actions.length, metadata, conflicts};
}

/** Validate the complete catalog before changing any registered metadata. */
export function registerActionCatalog(value: unknown): ActionCatalogMetadata {
    const projection = actionMetadataFromCatalog(value);
    catalogMetadata = projection.metadata;
    return projection;
}
