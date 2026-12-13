import {dev} from "~/main";
import {automations, humanizeTriggerIdentifier, missingFormalAutomationDefinition} from "~/automations";
import type {ActionData, ShortcutData, WFWorkflowTrigger} from "~/main";
import {actions, actionText, missingFormalDefinition} from "~/actions";
import type {ActionDefinition} from "~/actions";
import {hasExternalMetadata, metadataFor, isRegisteredAppIntentDescriptor} from "~/metadata";
import {genericParameterEntries, resolveCardSource} from "~/generic-card";
import {renderInlineRef, renderUnstyledValue, renderValue} from "~/value";
import type {DictionaryItem} from "~/actions/dictionary";
import {applyStyles, renderClass, renderElement, renderText} from "~/element";
import {Colors} from "~/colors";
import {actionHeaderPresentation} from "~/presentation";
import {layoutActions} from "~/action-layout";
import type {PresentationDiagnostic} from "~/action-layout";
import {dictionaryRowPresentation} from "~/dictionary-value";
import {isReferenceEnvelope, tokenStringSegments} from "~/token-string";
import {referenceInventory} from "~/reference-index";
import type {ReferenceInventory} from "~/reference-index";
import {renderReferenceInventory} from "~/reference-panel";
import {renderActionOutline} from "~/action-outline";
import {renderActionParameters} from "~/action-parameters";
import {renderVariableFlow} from "~/variable-flow-panel";
import {registerPreviewPanel, togglePreviewPanel} from "~/panel-navigation";

export let container: HTMLElement;
export let containers: HTMLElement[] = [];
export let containerIndex: number = 0;

let shortcutActions: Array<ActionData>

interface ActionParameters {
    [key: string]: any
}

export const controlFlowStart = 0;
export const controlFlowItem = 1;
export const controlFlowEnd = 2;

let actionIndex = 0;
let actionTotal = 0;

export function renderShortcut(actionData: Array<ActionData>) {
    if (dev) {
        console.group('Render Shortcut');
    }

    shortcutActions = actionData;
    const root = container;
    resetContainers();
    lastAction = undefined;
    const layout = layoutActions(shortcutActions, actions);
    const diagnostics: PresentationDiagnostic[] = [];
    const layoutWarnings = new Map<number, PresentationDiagnostic[]>();
    for (const diagnostic of layout.diagnostics) {
        const warnings = layoutWarnings.get(diagnostic.actionIndex) ?? [];
        warnings.push(diagnostic);
        layoutWarnings.set(diagnostic.actionIndex, warnings);
    }
    actionIndex = 0;
    actionTotal = shortcutActions.length;
    for (const placement of layout.placements) {
        const action = shortcutActions[placement.actionIndex];
        actionIndex = placement.actionIndex + 1;
        while (containerIndex > placement.depth) prevContainer();
        const identifier = action.WFWorkflowActionIdentifier.replace(/^is\.workflow\.actions\./, '');
        const warnings = [...(layoutWarnings.get(placement.actionIndex) ?? [])];
        const card = renderAction(identifier, action, warnings);
        diagnostics.push(...warnings);
        card.setAttribute('data-action-index', String(placement.actionIndex));
        for (const diagnostic of warnings) {
            const warning = renderElement('div', {
                className: 'sp-presentation-diagnostic',
                innerText: diagnostic.message,
                role: 'note',
            });
            card.appendChild(warning);
        }
        container.appendChild(card);
        if (placement.role === 'start' || placement.role === 'branch') {
            newContainer();
        }
    }
    // Even an incomplete group must return the complete root to its caller.
    container = root;
    resetContainers();
    root.setAttribute('data-action-count', String(layout.actionCount));
    if (dev) {
        console.groupEnd();
    }
    return diagnostics;
}

export function resetContainers() {
    containers = [container];
    containerIndex = 0;
}

export function newContainer() {
    const renderContainer = renderClass('sp-sub-container')
    container.appendChild(renderContainer);
    containers[++containerIndex] = renderContainer;
    container = renderContainer;
}

export function prevContainer() {
    if (containerIndex === 0) {
        return;
    }
    container = containers[--containerIndex];
    containers.length = containerIndex + 1;
}

export function setContainer(newContainer: HTMLElement) {
    container = newContainer;
}

function renderCardContent(element: HTMLElement) {
    return renderClass('card-content',
        renderList(element)
    )
}

// Get action by UUID from actions tree.
export function getActionByUUID(uuid: string): ActionDefinition | null {
    for (const action of shortcutActions) {
        const identifier = action.WFWorkflowActionIdentifier.replace('is.workflow.actions.', '')
        if (
            !Object.prototype.hasOwnProperty.call(action.WFWorkflowActionParameters ?? {}, "UUID") ||
            // @ts-ignore
            action.WFWorkflowActionParameters["UUID"] !== uuid ||
            !actions[identifier]
        ) {
            continue;
        }

        return actions[identifier];
    }
    return null;
}

function renderAction(identifier: string, action: ActionData, diagnostics: PresentationDiagnostic[]): HTMLElement {
    if (dev) {
        console.group(`(${actionIndex}/${actionTotal}) Render ${action.WFWorkflowActionIdentifier}`);
    }

    const card = document.createElement('div');
    card.className = 'card';

    // @ts-ignore
    if (action.WFWorkflowActionParameters?.["UUID"]) {
        // @ts-ignore
        card.id = `action-${action.WFWorkflowActionParameters["UUID"]}`
    }

    renderActionConnection(card, action);

    let actionData = null;
    const source = resolveCardSource(
        Boolean(actions[identifier]),
        hasExternalMetadata(action.WFWorkflowActionIdentifier) || hasExternalMetadata(identifier),
    );
    if (source === 'definition') {
        if (dev) {
            console.log('Found definition.');
        }
        actionData = actions[identifier];
        if (actionData.title) {
            identifier = actionData.title;
        }
    } else if (source === 'metadata') {
        // Host-provided metadata gives unknown actions a titled card while
        // parameters still render through the generic path.
        const metadata = metadataFor(action.WFWorkflowActionIdentifier) ?? metadataFor(identifier);
        if (metadata) {
            actionData = {...metadata, title: metadata.title ?? identifier} as ActionDefinition;
            identifier = metadata.title ?? identifier;
        }
    }
    if (actionData && actionData.render) {
        try {
            card.appendChild(renderCardContent(actionData.render(card, action.WFWorkflowActionParameters ?? {})));
            if (dev) {
                console.log('Rendered by definition function.');
                console.groupEnd();
            }
            return card;
        } catch {
            // Preserve this action and its original parameters when a specialized
            // display cannot understand them; never drop the rest of the shortcut.
            card.replaceChildren();
            diagnostics.push({
                actionIndex: actionIndex - 1,
                code: 'specialized-render-fallback',
                message: 'This action uses its full parameter view because its specialized preview could not be displayed.',
            });
        }
    }
    if (!actionData && action.WFWorkflowActionIdentifier && !hasExternalMetadata(action.WFWorkflowActionIdentifier)) {
        missingFormalDefinition(action.WFWorkflowActionIdentifier)
    }
    const auto = document.createElement('div');
    const header = actionData ? renderActionHeader(actionData) : renderHeader(renderActionIcon('gear', 'white', 'darkgray'), identifier);
    auto.appendChild(header);
    if (action.WFWorkflowActionParameters) {
        auto.appendChild(renderParameters(actionData, action.WFWorkflowActionParameters, action.WFWorkflowActionIdentifier));
    }
    card.appendChild(renderCardContent(auto));

    if (dev) {
        console.log('Automatically rendered.');
        console.groupEnd();
    }

    return card;
}

let lastAction: ActionData | undefined;

function renderActionConnection(card: HTMLElement, action: ActionData) {
    if (lastAction && lastAction.WFWorkflowActionParameters) {
        const outputUUIDs: string[] = [];
        for (const i in action.WFWorkflowActionParameters) {
            // @ts-ignore
            const paramValue = action.WFWorkflowActionParameters[i];
            if (paramValue === null || typeof paramValue !== 'object' || Array.isArray(paramValue)) continue;
            // A UUID-shaped field inside opaque data does not prove a connection.
            const segments = tokenStringSegments(paramValue);
            if (segments !== null) {
                for (const segment of segments) {
                    if ('attachment' in segment && segment.attachment.Type === 'ActionOutput' &&
                        typeof segment.attachment.OutputUUID === 'string') {
                        outputUUIDs.push(segment.attachment.OutputUUID);
                    }
                }
                continue;
            }
            if (isReferenceEnvelope(paramValue) && paramValue.Value.Type === 'ActionOutput' &&
                typeof paramValue.Value.OutputUUID === 'string') {
                outputUUIDs.push(paramValue.Value.OutputUUID);
            }
        }
        if (outputUUIDs.length !== 0) {
            for (let j in lastAction.WFWorkflowActionParameters) {
                if (j !== "UUID") {
                    continue;
                }
                // @ts-ignore
                const UUID = lastAction.WFWorkflowActionParameters[j];
                if (!outputUUIDs.includes(UUID)) {
                    continue;
                }
                card.classList.add('sp-linked-action');
            }
        }
    }
    lastAction = action;
}

export function renderActionIcon(icon: string = 'gear', color?: string, background?: string): string {
    const actionIcon = document.createElement('div');
    actionIcon.className = 'sp-action-icon';
    if (background) {
        actionIcon.style.backgroundColor = background;
    }
    if (color) {
        actionIcon.style.color = color;
    }

    const i = document.createElement('i');
    i.className = 'icon f7-icons';
    i.innerText = icon;
    actionIcon.appendChild(i);

    return actionIcon.outerHTML;
}

export function renderActionHeader(actionData: ActionDefinition, ...content: HTMLElement[]) {
    const presentation = actionHeaderPresentation(actionData);
    const icon = renderActionIcon(presentation.icon, presentation.color, presentation.background);

    const container = document.createElement('div');

    const actionTitle = document.createElement('div');
    if (actionData.title) {
        actionTitle.className = 'sp-action-title';
        actionTitle.textContent = actionData.title ?? '';
    }

    if (content) {
        const flexbox = document.createElement('div');
        flexbox.style.display = 'flex';
        flexbox.style.gap = '0.3rem 0.5rem';
        flexbox.style.flexWrap = 'wrap';

        if (actionData.title) {
            flexbox.appendChild(actionTitle);
        }
        flexbox.append(...content);

        container.appendChild(flexbox);
    } else if (actionData.title) {
        container.appendChild(actionTitle);
    }

    // Keep the same wrapper without recreating reference nodes and losing their handlers.
    const titleContent = document.createElement('div');
    titleContent.className = 'item-title';
    titleContent.append(...container.childNodes);
    const headerListItem = renderListItem(icon, titleContent);
    headerListItem.classList.add('action-header');

    return headerListItem;
}

export function renderContainer(...content: HTMLElement[]) {
    const container = document.createElement('div');

    if (content) {
        const flexbox = document.createElement('div');
        flexbox.style.display = 'flex';
        flexbox.style.gap = '0.3rem 0.5rem';
        flexbox.style.flexWrap = 'wrap';

        flexbox.append(...content);

        container.appendChild(flexbox);
    }

    return renderElement('div', {}, container);
}

export function renderHeader(media: string | null, title: string): HTMLElement {
    const actionTitle = document.createElement('div');
    actionTitle.className = 'sp-action-title';
    actionTitle.textContent = title;

    return renderListItem(media, title ? actionTitle.outerHTML : '');
}

export function renderActionContent(...content: HTMLElement[]): HTMLElement {
    return renderClass('sp-action-content', ...content);
}

export function renderList(...content: HTMLElement[]): HTMLElement {
    return renderClass('list',
        renderElement('ul', {}, ...content)
    )
}

export function renderInsetList(...content: HTMLElement[]): HTMLElement {
    return renderClass('list list-strong inset list-dividers',
        renderElement('ul', {}, ...content)
    )
}

export function renderListItem(image?: HTMLElement | string | null, title?: HTMLElement | string, after?: HTMLElement | string): HTMLElement {
    const item = document.createElement('li');
    const content = document.createElement('div');
    content.className = 'item-content';
    content.style.alignItems = 'baseline';

    if (image) {
        const media = document.createElement('div');
        media.className = 'item-media';
        // @ts-ignore
        if (image.innerHTML) {
            // @ts-ignore
            media.innerHTML = image.innerHTML;
        } else {
            media.innerHTML = String(image);
        }
        content.appendChild(media);
    }

    if (title || after) {
        const inner = document.createElement('div');
        inner.className = 'item-inner';
        if (title) {
            if (title instanceof HTMLElement) {
                inner.appendChild(title);
            } else {
                const titleText = document.createElement('div');
                titleText.className = 'item-title';
                titleText.innerHTML = title;
                inner.appendChild(titleText)
            }
        }
        if (after) {
            const afterText = document.createElement('div');
            afterText.className = 'item-after';
            // @ts-ignore
            afterText.appendChild(after);
            inner.appendChild(afterText);
        }
        content.appendChild(inner);
    }

    item.appendChild(content);

    return item;
}

// Implementation-only keys are centralized in generic-card.ts.
export function renderParameters(actionData: ActionDefinition | null, parameters: ActionParameters, identifier?: string): HTMLElement {
    const li = document.createElement('li');
    const ul = document.createElement('ul');
    for (const entry of genericParameterEntries(parameters as Record<string, unknown>, actionData?.params)) {
        // Parameter names and catalog labels are text, unlike the internal
        // header markup supported by renderListItem's string overload.
        let label: HTMLElement | string = entry.label;
        if (entry.label) {
            label = document.createElement('div');
            label.className = 'item-title';
            label.textContent = entry.label;
        }
        // @ts-ignore
        const row = renderListItem(null, label, renderValue(entry.value, entry.key));
        if (entry.key === 'AppIntentDescriptor' && identifier &&
            isRegisteredAppIntentDescriptor(identifier, entry.value)) {
            // Keep the original value node intact. A browser-native disclosure
            // provides keyboard access without changing the full Details model.
            const details = renderElement('details', {className: 'sp-app-intent-disclosure'},
                renderElement('summary', {
                    textContent: 'Action details', dir: 'auto',
                    style: 'padding:12px 16px;text-align:start;cursor:pointer',
                }),
                renderElement('ul', {}, row),
            );
            ul.appendChild(renderElement('li', {}, details));
        } else {
            ul.appendChild(row);
        }
    }
    li.appendChild(ul);

    return li;
}

export const contentItemTypes = {
    "WFAppStoreAppContentItem": "App store app",
    "WFAppContentItem": "Installed app",
    "WFArticleContentItem": "Article",
    "WFContactContentItem": "Contact",
    "WFDateContentItem": "Date",
    "WFEmailAddressContentItem": "Email address",
    "WFDictionaryContentItem": "Dictionary",
    "WFFolderContentItem": "Folder",
    "WFGenericFileContentItem": "File",
    "WFImageContentItem": "Image",
    "WFiTunesProductContentItem": "iTunes Product",
    "WFLocationContentItem": "Location",
    "WFDCMapsLinkContentItem": "Map link",
    "WFAVAssetContentItem": "Media",
    "WFPDFContentItem": "PDF",
    "WFPhoneNumberContentItem": "Phone number",
    "WFRichTextContentItem": "Rich Text",
    "WFSafariWebPageContentItem": "Safari web page",
    "WFStringContentItem": "Text",
    "WFNumberContentItem": "Number",
    "WFURLContentItem": "URL",
};

const workflowTypes = {
    "MenuBar": "Menubar",
    "QuickActions": "Quick Actions",
    "ActionExtension": "Share Sheet",
    "NCWidget": "Notifications Center",
    "Sleep": "Sleep Mode",
    "Watch": "Apple Watch",
    "ReceivesOnScreenContent": "What's On Screen",
    "WFWorkflowTypeShowInSearch": "Search",
    "WFWorkflowTypeReceivesInputFromSearch": "Search Result",
}

const workflows = {
    MenuBar: "MenuBar",
    QuickActions: "QuickActions",
    ActionExtension: "ActionExtension",
    NCWidget: "NCWidget",
    Sleep: "Sleep",
    Watch: "Watch",
    ReceivesOnScreenContent: "ReceivesOnScreenContent",
    ShowInSearch: "WFWorkflowTypeShowInSearch",
    ReceivesInputFromSearch: "WFWorkflowTypeReceivesInputFromSearch",
}

const quickActions = {
    Finder: "Finder",
    Services: "Services",
}

export function renderInputs(shortcut: ShortcutData) {
    if (!shortcut.WFWorkflowHasShortcutInputVariables) {
        return;
    }
    const card = document.createElement('div');
    card.className = 'card sp-linked-action';
    card.id = 'shortcut-input'

    const labelFor = (value: unknown, labels: Record<string, string>) =>
        typeof value === 'string' && Object.prototype.hasOwnProperty.call(labels, value)
            ? labels[value]
            : value;
    const inputClasses = shortcut.WFWorkflowInputContentItemClasses;
    const knownInputClasses = Object.keys(contentItemTypes);
    let inputs: unknown[] = [];
    if (inputClasses) {
        // Any means the complete original set, with no duplicates or unknowns.
        if (inputClasses.length === knownInputClasses.length &&
            new Set(inputClasses).size === knownInputClasses.length &&
            knownInputClasses.every(input => inputClasses.includes(input))) {
            inputs = ['Any'];
        } else {
            for (const input of inputClasses) {
                inputs.push(labelFor(input, contentItemTypes));
            }
        }
    }

    let workflows = [];
    if (shortcut.WFWorkflowTypes) {
        for (const workflow of shortcut.WFWorkflowTypes.filter(wt => wt !== 'Watch' && wt !== 'WFWorkflowTypeShowInSearch')) {
            workflows.push(labelFor(workflow, workflowTypes));
        }
    }

    const render = renderActionHeader({
            title: 'Receives',
            icon: 'layers_fill',
            color: Colors.Blue,
            background: 'transparent',
        },
        renderValue(inputs.length !== 0 ? inputs.join(', ') : null, 'No'),
        actionText('input from'),
        renderValue(workflows.length !== 0 ? workflows.join(', ') : null, 'Nowhere')
    );

    render.appendChild(renderShortcutOutputSurfaceBehavior(shortcut))

    card.innerHTML = renderCardContent(render).outerHTML;

    container.appendChild(card);
}

function toggleModal(event: Event) {
    togglePreviewPanel(event, "details");
}

function toggleVariables(event: Event) {
    togglePreviewPanel(event, "variables");
}

export function createReferenceInventory(actionData: Array<ActionData>): ReferenceInventory {
    const definitions: Record<string, ActionDefinition> = Object.create(null);
    for (const action of actionData) {
        const identifier = action.WFWorkflowActionIdentifier.replace(/^is\.workflow\.actions\./, "");
        definitions[identifier] = Object.prototype.hasOwnProperty.call(actions, identifier) ? actions[identifier] :
            metadataFor(action.WFWorkflowActionIdentifier) ?? metadataFor(identifier) ?? {};
    }
    return referenceInventory(actionData, definitions);
}

export function renderVariables(actionData: Array<ActionData>, inventory = createReferenceInventory(actionData)): void {
    let variables = [];
    let variableNames: string[] = [];
    for (const action of actionData) {
        if (action.WFWorkflowActionIdentifier === 'is.workflow.actions.setvariable') {
            // @ts-ignore
            const variableName = action.WFWorkflowActionParameters?.["WFVariableName"] as string
            if (!variableNames.includes(variableName)) {
                variableNames.push(variableName)
                variables.push(renderElement('div', {},
                    // @ts-ignore
                    renderInlineRef(null, variableName)
                ));
            }
        }
    }

    const controls = renderElement('div', {},
            renderElement('button', {
                    type: 'button',
                    className: 'link text-color-blue sp-show-variables',
                    onclick: toggleVariables,
                    ariaLabel: 'View Shortcut Variables',
                    ariaExpanded: 'false',
                    title: 'Variables',
                },
                renderInlineIcon('f_cursive'),
            ), renderElement('div', {className: 'sp-variables-container', role: 'dialog', ariaLabel: 'Shortcut Variables'},
                renderElement('div', {className: 'sp-panel-controls'},
                    renderElement('button', {
                        type: 'button', className: 'link text-color-blue sp-close-variables',
                        onclick: toggleVariables, ariaLabel: 'Close Shortcut Variables', title: 'Close Shortcut Variables',
                    }, renderInlineIcon('xmark')),
                ),
                ...variables, renderVariableFlow(actionData, inventory, layoutActions(actionData, actions)), renderReferenceInventory(inventory, contentItemTypes))
    );
    container.prepend(controls);
    registerPreviewPanel(container, controls.querySelector<HTMLElement>('.sp-variables-container')!,
        controls.querySelector<HTMLButtonElement>('.sp-show-variables')!,
        controls.querySelector<HTMLButtonElement>('.sp-close-variables')!, "variables");
}

export function renderDetails(shortcut: ShortcutData, inventory = createReferenceInventory(shortcut.WFWorkflowActions ?? [])): void {
    const parameters = renderActionParameters(shortcut.WFWorkflowActions ?? [], inventory, contentItemTypes);
    // Framework7 resolves tab links in the whole document. Keep each dialog's
    // targets unique, retaining the original IDs whenever they are available.
    let tabSuffix = '';
    let tabNumber = 0;
    const hasTabID = (id: string) => document.getElementById(id) || container.querySelector('#' + id);
    while (hasTabID('tab-details' + tabSuffix) || hasTabID('tab-setup' + tabSuffix)) {
        tabSuffix = '-' + ++tabNumber;
    }
    const detailsTabID = 'tab-details' + tabSuffix;
    const setupTabID = 'tab-setup' + tabSuffix;

    container.appendChild(renderElement('div', {
            className: 'sp-modal',
            role: 'dialog',
            ariaLabel: 'Shortcut Details',
        },
        renderClass('sp-modal-content',
            renderElement('div', {style: 'margin:1rem'},
                renderElement('div', {style: 'text-align:right'},
                    renderElement('button', {
                            type: 'button',
                            className: 'link text-color-blue sp-close-details',
                            onclick: toggleModal,
                            ariaLabel: 'Close Shortcut Details',
                            title: 'Close Shortcut Details',
                        },
                        renderInlineIcon('xmark'),
                    ),
                ),
                renderTabbar([
                    {
                        text: 'Details',
                        target: detailsTabID,
                    },
                    {
                        text: 'Setup',
                        target: setupTabID,
                    },
                ]),
            ),
            renderClass('tabs',
                renderElement('div', {
                    className: 'tab tab-active',
                    id: detailsTabID
                }, ...renderDetailsTab(shortcut), renderActionOutline(shortcut.WFWorkflowActions ?? [], inventory, parameters.select), parameters.element, renderReferenceInventory(inventory, contentItemTypes)),
                renderElement('div', {
                    className: 'tab',
                    id: setupTabID,
                }, ...renderSetupTab(shortcut)),
            ),
        )
    ))

    container.appendChild(renderElement('button', {
            type: 'button',
            className: 'link text-color-blue sp-open-details',
            onclick: toggleModal,
            ariaLabel: 'View Shortcut Details',
            ariaExpanded: 'false',
            ariaHasPopup: 'dialog',
            title: 'Shortcut Details',
        },
        renderInlineIcon('info_circle'),
    ));
    registerPreviewPanel(container, container.querySelector<HTMLElement>(':scope > .sp-modal')!,
        container.querySelector<HTMLButtonElement>(':scope > .sp-open-details')!,
        container.querySelector<HTMLButtonElement>(':scope > .sp-modal .sp-close-details')!, "details");
}

function renderDetailsTab(shortcut: ShortcutData): HTMLElement[] {
    return [
        renderInsetList(
            renderListItem(renderActionIcon('square_arrow_up', 'white', Colors.Blue), 'Show in Share Sheet',
                renderValue(shortcut.WFWorkflowTypes ?
                    shortcut.WFWorkflowTypes.includes(workflows.ActionExtension) : false)
            ),
            renderListItem(renderActionIcon('search', 'white', Colors.Gray), 'Show in Search/Spotlight',
                renderValue(shortcut.WFWorkflowTypes ?
                    shortcut.WFWorkflowTypes.includes(workflows.ShowInSearch) : false)
            ),
        ),
        renderBlockTitle('Mac'),
        renderInsetList(
            renderListItem(renderActionIcon('macwindow', 'white', Colors.Gray), 'Pin in Menu Bar',
                renderValue(shortcut.WFWorkflowTypes ?
                    shortcut.WFWorkflowTypes.includes(workflows.MenuBar) : false)
            ),
            renderListItem(renderActionIcon('doc_text_viewfinder', 'white', Colors.Red), 'Receive What\'s On Screen',
                renderValue(shortcut.WFWorkflowTypes ?
                    shortcut.WFWorkflowTypes.includes(workflows.ReceivesOnScreenContent) : false)
            ),
            renderListItem(renderActionIcon('doc_fill', 'white', Colors.Gray), 'Show as Quick Action',
                renderValue(shortcut.WFWorkflowTypes ?
                    shortcut.WFWorkflowTypes.includes(workflows.QuickActions) : false)
            ),
            renderActionContent(
                renderListItem(renderActionIcon('folder_fill', 'white', Colors.Blue), 'Finder',
                    renderValue(shortcut.WFQuickActionSurfaces ?
                        shortcut.WFQuickActionSurfaces.includes(quickActions.Finder) : false)
                ),
                renderListItem(renderActionIcon('gear_alt_fill', 'white', Colors.Gray), 'Services Menu',
                    renderValue(shortcut.WFQuickActionSurfaces ?
                        shortcut.WFQuickActionSurfaces.includes(quickActions.Services) : false)
                )
            ),
            renderListItem(renderActionIcon('doc_text_search', 'white', Colors.Gray), 'Receive Input from Spotlight',
                renderValue(shortcut.WFWorkflowTypes ?
                    shortcut.WFWorkflowTypes.includes(workflows.ReceivesInputFromSearch) : false)
            ),
        ),
        renderBlockTitle('Apple Watch'),
        renderInsetList(
            renderListItem(null, 'Show on Apple Watch',
                renderValue(shortcut.WFWorkflowTypes ?
                    shortcut.WFWorkflowTypes.includes(workflows.Watch) : false)
            ),
        )
    ];
}

export function renderBlockTitle(title: string): HTMLElement {
    return renderElement('div', {
        className: 'block-title',
        innerText: title,
        style: 'text-align:left',
    })
}

function renderSetupTab(shortcut: ShortcutData): HTMLElement[] {
    const questions: HTMLElement[] = [];
    const source: unknown = shortcut.WFWorkflowImportQuestions;
    const workflowActions = Array.isArray(shortcut.WFWorkflowActions) ? shortcut.WFWorkflowActions : [];
    const rawQuestion = (value: unknown, message: string, index?: number): HTMLElement => {
        const row = renderListItem(null, renderElement('div', {style: 'text-align: left'},
            renderElement('div', {className: 'item-title-row'},
                renderElement('div', {className: 'item-title'},
                    renderElement('strong', {textContent: index === undefined ? 'Import questions' : `Import question ${index + 1}`}),
                ),
            ),
            renderElement('div', {className: 'sp-presentation-diagnostic', role: 'note', textContent: message}),
            renderScrollableContent(renderElement('pre', {
                className: 'sp-raw-value',
                textContent: JSON.stringify(value, null, 2) ?? String(value),
            })),
        ));
        // This is the actual import-question array position, not an inferred
        // action identity or compiler source mapping.
        if (index !== undefined) row.setAttribute('data-import-question-index', String(index));
        return row;
    };

    if (source !== undefined && !Array.isArray(source)) {
        questions.push(rawQuestion(source, 'The original import-question data is shown because it is not a question list.'));
    } else if (Array.isArray(source)) {
        for (let index = 0; index < source.length; index++) {
            const question = source[index];
            const fields = ['ActionIndex', 'Category', 'DefaultValue', 'ParameterKey', 'Text'];
            if (!question || typeof question !== 'object' || Array.isArray(question) ||
                Object.keys(question).some(key => !fields.includes(key)) ||
                !Object.prototype.hasOwnProperty.call(question, 'Text') ||
                !Object.prototype.hasOwnProperty.call(question, 'DefaultValue') ||
                (question.Category !== undefined && typeof question.Category !== 'string') ||
                (question.ParameterKey !== undefined && typeof question.ParameterKey !== 'string')) {
                questions.push(rawQuestion(question, 'The original question is shown because its fields could not be verified.', index));
                continue;
            }
            const target = question.ActionIndex;
            const shortcutAction = typeof target === 'number' && Number.isInteger(target) && target >= 0 && target < workflowActions.length
                ? workflowActions[target] : undefined;
            if (!shortcutAction || typeof shortcutAction.WFWorkflowActionIdentifier !== 'string') {
                questions.push(rawQuestion(question, 'The original question is shown because its action could not be found.', index));
                continue;
            }

            try {
                const rawIdentifier = shortcutAction.WFWorkflowActionIdentifier;
                const identifier = rawIdentifier.replace(/^is\.workflow\.actions\./, '');
                const cardSource = resolveCardSource(
                    Object.prototype.hasOwnProperty.call(actions, identifier),
                    hasExternalMetadata(rawIdentifier) || hasExternalMetadata(identifier),
                );
                const action = cardSource === 'definition' ? actions[identifier] : cardSource === 'metadata'
                    ? metadataFor(rawIdentifier) ?? metadataFor(identifier) : null;
                const row = renderListItem(
                    renderActionIcon(action?.icon ?? 'gear', action?.color ?? 'white', action?.background ?? Colors.Gray),
                    renderElement('div', {style: 'text-align: left'},
                        renderElement('div', {className: 'item-title-row'},
                            renderElement('div', {className: 'item-title'},
                                renderElement('strong', {textContent: action?.title ?? identifier}),
                            ),
                        ),
                        actionText('Question:'),
                        renderScrollableContent(renderUnstyledValue(question.Text, 'Question')),
                        actionText('Default Answer:'),
                        renderScrollableContent(renderUnstyledValue(question.DefaultValue, 'Default Value')),
                    ),
                );
                row.setAttribute('data-import-question-index', String(index));
                questions.push(row);
            } catch {
                // An unsupported rich value must not discard this question,
                // its neighbours, or the rest of the shortcut.
                questions.push(rawQuestion(question, 'The original question is shown because its value preview could not be displayed.', index));
            }
        }
        if (!source.length) {
            questions.push(renderListItem(null,
                renderElement('div', {textContent: 'No import questions'}),
            ));
        }
    }

    return [
        renderElement('div', {
                className: 'block',
                style: 'text-align:left;min-width:20rem',
            },
            renderElement('h3', {innerText: 'Import Questions'}),
        ),
        renderInsetList(...questions)
    ];
}

export function renderAutomations(shortcut: ShortcutData) {
    if (!shortcut.WFWorkflowTriggers || !shortcut.WFWorkflowTriggers.length) {
        return;
    }
    let t = 0;
    for (const trigger of shortcut.WFWorkflowTriggers) {
        const card = document.createElement('div');
        card.className = 'card';
        if (t === 0 && !shortcut.WFWorkflowHasShortcutInputVariables) {
            card.classList.add('sp-linked-action');
        }

        card.innerHTML = renderCardContent(renderAutomation(card, trigger)).outerHTML;

        container.appendChild(card);

        t++
        if (t >= 1 && t !== shortcut.WFWorkflowTriggers.length) {
            // @ts-ignore
            container.appendChild(renderElement('div', {className: 'sp-automation-or'}, renderText('or')))
        }
    }
}

function renderAutomation(card: HTMLElement, trigger: WFWorkflowTrigger): HTMLElement {
    const parameters: ActionParameters = trigger.WFTriggerSerializedParameters ?? {};

    const definition = automations[trigger.WFTriggerIdentifier];
    if (definition && definition.render) {
        return definition.render(card, parameters);
    }

    missingFormalAutomationDefinition(trigger.WFTriggerIdentifier);

    const auto = document.createElement('div');
    auto.appendChild(renderHeader(
        renderActionIcon('gear', 'white', 'darkgray'),
        humanizeTriggerIdentifier(trigger.WFTriggerIdentifier)
    ));
    if (Object.keys(parameters).length) {
        auto.appendChild(renderParameters(null, parameters));
    }

    return auto;
}

export function renderScrollableContent(...content: HTMLElement[]) {
    return renderClass('sp-scrollable-action-content', ...content)
}

export function renderTabbar(tabNames: Array<string | SegmentedButton>): HTMLElement {
    const tabLinks = tabNames.map((tabName, index) => renderElement('a', {
        href: '#' + (typeof tabName === 'string' ? 'tab-' + tabName.toLowerCase() : tabName.target),
        className: index === 0 ? 'tab-link tab-link-active' : 'tab-link',
        innerText: typeof tabName === 'string' ? tabName : tabName.text,
    }));

    return renderClass('toolbar tabbar',
        renderClass('toolbar-inner',
            renderClass('toolbar-pane segmented', ...tabLinks),
        ),
    );
}

interface SegmentedButton {
    text: string
    target?: string
}

export function renderSegmentedControl(buttons: Array<SegmentedButton>) {
    const segmented = renderElement('p', {className: 'segmented segmented-strong'});
    for (const i in buttons) {
        const props = buttons[i];
        const button = renderElement('a', {
            href: '#' + (props.target ?? 'tab-' + props.text.toLowerCase()),
            className: 'button tab-link',
            innerText: props.text
        })
        if (i === "0") {
            button.classList.add('button-active');
        }
        button.onclick = () => {
            segmented.querySelectorAll('a')?.forEach(b => b.classList.remove('button-active'));
            button.classList.add('button-active');
        };
        segmented.appendChild(button);
    }
    segmented.appendChild(renderElement('span', {className: 'segmented-highlight'}))

    return segmented
}

export function renderDictionary(data: unknown[]) {
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    thead.innerHTML = '<tr><th>Key</th><th>Type</th><th>Value</th></tr>';
    table.appendChild(thead);

    const footer = document.createElement('div');
    footer.className = 'sp-action-list-footer';
    const itemsSize = data ? data.length : 0;
    footer.innerText = itemsSize + ' item' + (itemsSize != 1 ? 's' : '');

    return renderElement('div', {},
        table,
        renderClass('treeview', ...renderTreeItems(data)),
        footer
    )
}

export function renderTreeItems(data: unknown[]) {
    let items: HTMLElement[] = [];
    let idx = 0;
    for (let item of data) {
        idx++;
        const row = dictionaryRowPresentation(item);

        let children: HTMLElement[] = [];

        let key = null;
        if (row.hasKey) {
            key = renderUnstyledValue(row.key, 'Key')
        } else {
            // @ts-ignore
            key = renderElement('div', {className: 'fade'}, renderText(`Item ${idx}`));
        }

        let values: HTMLElement;
        if (row.children !== undefined) {
            children.push(...renderTreeItems(row.children));
            values = renderElement('div', {className: 'fade', textContent: `${row.children.length} items`});
        } else {
            values = row.raw
                ? renderElement('div', {className: 'sp-value sp-unstyled-value sp-raw-value', textContent: JSON.stringify(row.value, null, 2) ?? String(row.value)})
                : renderUnstyledValue(row.value, 'Value');
        }

        items.push(renderTreeItem([
            renderElement('div', {className: 'tree-row'},
                key,
                // @ts-ignore
                renderElement('div', {}, renderText(row.type)),
                values,
            ),
        ], ...children));
    }

    return items;
}

export function renderTreeItem(contents: HTMLElement[], ...children: HTMLElement[]): HTMLElement {
    let itemRoot: HTMLElement[] = [];
    if (children.length !== 0) {
        itemRoot.push(renderClass('treeview-toggle'));
    }

    itemRoot.push(renderClass('treeview-item-content',
        renderClass('treeview-item-label', ...contents)
    ));

    return renderClass('treeview-item',
        renderClass('treeview-item-root', ...itemRoot),
        renderClass('treeview-item-children', ...children)
    );
}

export function renderLabel(label: string, ...children: HTMLElement[]) {

    return renderElement('div',
        {className: 'sp-label'},
        // @ts-ignore
        renderText(label + ':'),
        ...children
    );
}

export function renderInlineIcon(icon: string) {
    return renderElement('i', {className: 'icon f7-icons'},
        // @ts-ignore
        renderText(icon),
    )
}

enum NoInputBehavior {
    ShowError = 'WFWorkflowNoInputBehaviorShowError',
    GetClipboard = 'WFWorkflowNoInputBehaviorGetClipboard',
    AskForInput = 'WFWorkflowNoInputBehaviorAskForInput',
}

export interface WFWorkflowNoInputBehavior {
    Name: NoInputBehavior
    Parameters?: NoInputBehaviorParameters
}

interface NoInputBehaviorParameters {
    Error?: string
    ItemClass?: string
}

export interface StopAndOutputParameters {
    WFOutput: string | object
    WFNoOutputSurfaceBehavior: string
    WFResponse: string | object
}

export function renderOutputSurfaceBehavior(WFNoOutputSurfaceBehavior: any, WFResponse: any = null): HTMLElement {
    const flexbox = renderElement('div')
    applyStyles(flexbox, {
        display: 'flex',
        gap: '10px',
        alignItems: 'center',
        margin: '0 16px',
        height: '3rem',
    })

    flexbox.appendChild(renderValue(WFNoOutputSurfaceBehavior ?? 'Continue', 'Behavior'));
    if (WFResponse) {
        flexbox.appendChild(renderValue(WFResponse, 'Result'));
    }


    return renderElement('div', {}, renderElement('div', {
        innerText: 'If there\'s nowhere to output:',
        className: 'sp-output-surface-behavior'
    }), flexbox);
}

export function renderShortcutOutputSurfaceBehavior(shortcut: ShortcutData): HTMLElement {
    let behavior: string = "Continue"
    let response: string = ""
    if (shortcut.WFWorkflowNoInputBehavior) {
        switch (shortcut.WFWorkflowNoInputBehavior.Name) {
            case NoInputBehavior.ShowError:
                behavior = 'Stop and Respond'
                if (shortcut.WFWorkflowNoInputBehavior.Parameters?.Error) {
                    response = shortcut.WFWorkflowNoInputBehavior.Parameters.Error
                }
                break;
            case NoInputBehavior.AskForInput:
                behavior = 'Ask For';
                if (shortcut.WFWorkflowNoInputBehavior.Parameters?.ItemClass) {
                    const itemClass = shortcut.WFWorkflowNoInputBehavior.Parameters.ItemClass;
                    const labels: Record<string, string> = contentItemTypes;
                    response = Object.prototype.hasOwnProperty.call(labels, itemClass)
                        ? labels[itemClass]
                        : itemClass;
                }
                break;
            case NoInputBehavior.GetClipboard:
                behavior = 'Get Clipboard'
        }
    }

    return renderOutputSurfaceBehavior(behavior, response)
}
