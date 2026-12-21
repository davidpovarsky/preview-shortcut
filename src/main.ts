import 'framework7/css/bundle';
import 'framework7-icons/css/framework7-icons.css';

import './style.css';

import {
    renderAutomations,
    renderDetails,
    createReferenceInventory,
    renderInputs,
    renderShortcut,
    renderVariables,
    resetContainers,
    setContainer,
    WFWorkflowNoInputBehavior
} from "~/render";

import {decodeShortcutInput} from "~/shortcut-input";
import {PreviewMount, resolvePreviewTarget} from "~/preview-lifecycle";
import type {ShortcutInput} from "~/shortcut-input";
export type {ShortcutInput} from "~/shortcut-input";

import Framework7 from 'framework7/lite/bundle';
import {renderClass, renderElement} from "~/element";
import {clearActionMetadata, registerActionMetadata} from "~/metadata";
import type {PresentationDiagnostic} from "~/action-layout";

export {
    actionMetadataFromCatalog,
    registerActionCatalog,
    clearActionMetadata,
    hasExternalMetadata,
    metadataFor,
    registerActionMetadata,
} from "~/metadata";
export type {ExternalActionMetadata, ExternalMetadataMap, ActionCatalogMetadata} from "~/metadata";
export {layoutActions} from "~/action-layout";
export type {ActionLayout, ActionPlacement, PresentationDiagnostic} from "~/action-layout";

declare global {
    interface Window {
        registerPreviewActionMetadata?: (entries: Record<string, object> | Array<[string, object]>) => void;
        clearPreviewActionMetadata?: () => void;
    }
}

window.registerPreviewActionMetadata = registerActionMetadata;
window.clearPreviewActionMetadata = clearActionMetadata;

export const dev = import.meta.env.DEV ?? false;

export interface PreviewOptions {
    selector: string
    name: string
    url: string
    data: ShortcutInput
    header: boolean
    meta: boolean
    automations: boolean
    variables: boolean
    framework7: Framework7
}

export interface ActionData {
    WFWorkflowActionIdentifier: string
    WFWorkflowActionParameters: object
}

export interface ShortcutData {
    WFWorkflowName?: string
    WFWorkflowIcon?: ShortcutIcon
    WFWorkflowActions?: Array<ActionData>
    WFWorkflowHasShortcutInputVariables?: boolean,
    WFWorkflowInputContentItemClasses?: Array<String>
    WFWorkflowOutputContentItemClasses?: Array<String>
    WFQuickActionSurfaces?: Array<String>
    WFWorkflowTypes?: Array<String>
    WFWorkflowImportQuestions?: Array<WFWorkflowImportQuestion>
    WFWorkflowNoInputBehavior?: WFWorkflowNoInputBehavior
    WFWorkflowTriggers?: Array<WFWorkflowTrigger>
}

export interface WFWorkflowTrigger {
    WFTriggerIdentifier: string
    WFTriggerSerializedParameters: object
    WFTriggerUUID: string
}

interface WFWorkflowImportQuestion {
    ActionIndex: number
    Category: string
    DefaultValue: string
    ParameterKey: string
    Text: string
}

interface ShortcutIcon {
    WFWorkflowIconStartColor: number
    WFWorkflowIconGlyphNumber: number
}

export const Log = {
    info(...message: string[]) {
        Log.log('info', ...message);
    },
    error(...message: unknown[]) {
        Log.log('err', ...message);
    },
    fail(...message: string[]) {
        Log.log('fail', ...message);
    },
    warn(...message: string[]) {
        Log.log('warn', ...message);
    },
    debug(...message: string[]) {
        Log.log('debug', ...message);
    },
    log(type: string, ...message: unknown[]) {
        const prefix = '[preview-shortcut]';
        switch (type) {
            case 'info':
                console.info(prefix, ...message);
                break;
            case 'err':
                console.error(prefix, ...message);
                break;
            case 'fail':
                throw new Error([prefix, ...message].join(' '));
            case 'warn':
                console.warn(prefix, ...message);
                break;
            case 'debug':
                if (!dev) {
                    return;
                }
                console.log(prefix, ...message);
                break;
        }
    }
};

export class ShortcutPreview {
    selector: string
    name: string | null
    url: string | null
    data: ShortcutData = {};
    diagnostics: PresentationDiagnostic[] = [];
    header: boolean
    meta: boolean
    automations: boolean
    variables: boolean
    framework7: Framework7
    darkColorScheme: MediaQueryList = window.matchMedia('(prefers-color-scheme: dark)')
    private loadRevision = 0;
    private mount: PreviewMount;

    constructor(options: Partial<PreviewOptions>) {
        if (dev) {
            Log.debug('Running in development mode.');
        }

        this.selector = options.selector ?? '#shortcut-preview';
        this.name = options.name ?? null;
        this.url = options.url ?? null;
        this.header = options.header ?? true;
        this.meta = options.meta ?? true;
        this.automations = options.automations ?? true;
        this.variables = options.variables ?? false;

        // A malformed new document must not revoke a valid existing owner.
        const input = options.data;
        const initial = input !== undefined && input !== null ? decodeShortcutInput(input) : undefined;
        if (initial === undefined && !this.url) {
            throw new Error('[preview-shortcut] Missing `data` or `url` option.');
        }
        const target = resolvePreviewTarget(this.selector);
        // Framework7 is an application singleton. Reuse the actual instance;
        // preview teardown never resets or destroys an application resource.
        const existing: unknown = Reflect.get(Framework7, 'instance');
        this.framework7 = options.framework7 ?? (existing instanceof Framework7 ? existing : new Framework7({
            theme: 'ios',
        }));
        if (options.framework7) {
            Log.debug('Inherited Framework7 instance.');
        }
        this.mount = new PreviewMount(target, () => {
            this.loadRevision++;
            this.darkColorScheme.onchange = null;
        });

        if (initial !== undefined) {
            this.loadRevision++;
            this.data = initial;
            this.preview();
            return;
        }
        this.loadURL();
    }

    /** Ignore pending reads without changing the current data or view. */
    cancelLoad(): void {
        this.loadRevision++;
    }

    /** Terminal and idempotent; remove only this current owner's rendered nodes. */
    destroy(): void {
        this.mount.destroy();
    }

    private requestIsCurrent(revision: number): boolean {
        return revision === this.loadRevision && this.mount.isCurrent();
    }

    load(data: ShortcutInput): void {
        this.mount.assertActive();
        // A newly opened document supersedes outstanding URL and file reads,
        // including when the new input is invalid. Decode before replacement.
        this.loadRevision++;
        const document = decodeShortcutInput(data);
        this.mount.assertActive();
        this.data = document;
        this.preview();
    }

    /** True if applied, false if superseded; current read/decode errors reject. */
    async loadFile(file: Blob): Promise<boolean> {
        this.mount.assertActive();
        const revision = ++this.loadRevision;
        let bytes: ArrayBuffer;
        try {
            bytes = await file.arrayBuffer();
        } catch (error) {
            if (!this.requestIsCurrent(revision)) return false;
            throw error;
        }
        if (!this.requestIsCurrent(revision)) return false;
        // Keep decode errors outside the read catch: load() advances revision,
        // so a current parser failure must not be mistaken for a stale read.
        this.load(bytes);
        return true;
    }

    loadURL(url?: string): void {
        this.mount.assertActive();
        if (url) {
            this.url = url;
        }
        const revision = ++this.loadRevision;
        fetch(String(this.url)).then(response => {
            if (!this.requestIsCurrent(revision)) return;
            if (response.status !== 200) {
                Log.fail(`Unable to load shortcut (${response.status}): ${this.url}`);
            }

            return response.arrayBuffer();
        }).then(response => {
            if (!this.requestIsCurrent(revision) || response === undefined) return;
            // load() advances the revision itself. Preserve its current parse
            // errors without letting stale request failures report as current.
            try {
                this.load(response);
            } catch (error) {
                if (this.mount.isCurrent()) Log.error(error);
            }
        }).catch(error => {
            if (this.requestIsCurrent(revision)) Log.error(error);
        });
    }

    preview() {
        this.mount.assertActive();
        const preview = this.mount.element;
        preview.classList.add('sp-preview');
        try {
            preview.innerHTML = '';

            const container = renderClass('sp-container ios');
            setContainer(container);

            // Framework7 sets light variables on .ios, so the container needs .dark itself
            container.classList.toggle('dark', this.darkColorScheme.matches);
            this.darkColorScheme.onchange = ({matches}) => container.classList.toggle('dark', matches);

            resetContainers()
            this.diagnostics = [];

            const references = this.variables || this.meta ? createReferenceInventory(this.data.WFWorkflowActions ?? []) : undefined;
            if (this.variables && this.data.WFWorkflowActions && this.data.WFWorkflowActions.length !== 0) {
                renderVariables(this.data.WFWorkflowActions, references)
            }
            if (this.meta) {
                renderDetails(this.data, references)
                const tabbar = container.querySelector<HTMLElement>(':scope > .sp-modal .tabbar');
                const toolbar = this.framework7.toolbar as {init?: (element: HTMLElement) => void} | undefined;
                // Framework7 schedules highlight writes on the next frame. Initialize
                // only when Details becomes visible, never during a pending file read.
                if (tabbar && toolbar?.init) {
                    container.querySelector(':scope > .sp-open-details')?.addEventListener('click',
                        () => toolbar.init?.(tabbar), {once: true});
                }
            }

            if (this.header) {
                const header = renderClass('sp-header');

                const icon = renderClass('shortcut-icon s64');
                if (this.data.WFWorkflowIcon) {
                    const iconColor: number = this.data.WFWorkflowIcon.WFWorkflowIconStartColor;
                    const iconGlyph: number = this.data.WFWorkflowIcon.WFWorkflowIconGlyphNumber;
                    icon.classList.add('c' + iconColor)
                    icon.classList.add('g' + iconGlyph)
                }
                header.appendChild(icon);

                const title = renderElement('div', {
                    className: 'sp-header-title',
                    innerText: this.name ?? this.data.WFWorkflowName ?? 'Shortcut',
                });
                header.appendChild(title);

                const actionCount = this.data?.WFWorkflowActions?.length ?? 0;
                const count = renderElement('div', {
                    className: 'sp-header-action-count',
                    innerText: actionCount + (actionCount === 1 ? ' action' : ' actions')
                });
                header.appendChild(count);

                preview.appendChild(header);
            }

            if (this.meta) {
                renderInputs(this.data);
            }
            if (this.automations) renderAutomations(this.data);

            if (this.data.WFWorkflowActions && this.data.WFWorkflowActions.length !== 0) {
                this.diagnostics = renderShortcut(this.data.WFWorkflowActions);
            } else {
                const empty = renderElement('div', {
                    className: 'sp-actions-empty',
                    innerText: 'This Shortcut contains 0 actions.'
                });
                container.appendChild(empty);
            }

            preview.appendChild(container);
        } finally {
            this.mount.captureRenderedNodes();
        }
    }
}
