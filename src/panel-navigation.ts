/** Instance-owned panel controls. No document listeners or retained detached DOM. */
type PanelKind = "details" | "variables";

interface PanelBinding {
    owner: HTMLElement;
    panel: HTMLElement;
    opener: HTMLButtonElement;
    closer: HTMLButtonElement;
    kind: PanelKind;
}

const panels = new WeakMap<HTMLElement, PanelBinding>();
const owners = new WeakMap<HTMLElement, Partial<Record<PanelKind, PanelBinding>>>();
let nextPanelID = 0;

function connected(binding: PanelBinding): boolean {
    const {owner, panel, opener, closer} = binding;
    return owner.isConnected && panel.isConnected && opener.isConnected && closer.isConnected &&
        panel.closest(".sp-container") === owner && opener.closest(".sp-container") === owner &&
        closer.closest(".sp-container") === owner && closer.closest("[data-sp-panel-kind]") === panel &&
        panels.get(panel) === binding && owners.get(owner)?.[binding.kind] === binding;
}

function isOpen(binding: PanelBinding): boolean {
    return binding.owner.ownerDocument.defaultView?.getComputedStyle(binding.panel).display !== "none";
}

/** Only the active panel of each kind is raised; other instances stay open. */
function activate(binding: PanelBinding): void {
    if (!connected(binding) || !isOpen(binding)) return;
    for (const node of binding.owner.ownerDocument.querySelectorAll<HTMLElement>(".sp-panel-raised")) {
        const other = panels.get(node);
        if (other?.kind === binding.kind) node.classList.remove("sp-panel-raised");
    }
    binding.panel.classList.add("sp-panel-raised");
}

function close(binding: PanelBinding, restoreFocus: boolean): void {
    if (!connected(binding)) return;
    binding.panel.style.display = "none";
    binding.panel.classList.remove("sp-panel-raised");
    binding.panel.setAttribute("aria-hidden", "true");
    binding.opener.setAttribute("aria-expanded", "false");
    if (restoreFocus) binding.opener.focus({preventScroll: true});
}

export function registerPreviewPanel(
    owner: HTMLElement, panel: HTMLElement, opener: HTMLButtonElement,
    closer: HTMLButtonElement, kind: PanelKind,
): void {
    // Registration happens while the original renderer assembles its own root.
    if (panel.closest(".sp-container") !== owner || opener.closest(".sp-container") !== owner ||
        closer.closest(".sp-container") !== owner || panels.has(panel)) return;
    const binding: PanelBinding = {owner, panel, opener, closer, kind};
    const owned = owners.get(owner) ?? {};
    if (owned[kind]) return;
    owned[kind] = binding;
    owners.set(owner, owned);
    panels.set(panel, binding);
    owner.classList.add("sp-panel-anchor");
    panel.dataset.spPanelKind = kind;
    let id: string;
    do { id = "sp-panel-" + kind + "-" + ++nextPanelID; }
    while (owner.ownerDocument.getElementById(id));
    panel.id = id;
    panel.setAttribute("aria-hidden", "true");
    panel.setAttribute("aria-modal", "false");
    opener.setAttribute("aria-controls", id);
    opener.setAttribute("aria-haspopup", "dialog");
    opener.setAttribute("aria-expanded", "false");
    const activateOwnPanel = (event: Event) => {
        const target = event.target;
        if (target instanceof Element && target.closest("[data-sp-panel-kind]") === panel &&
            target.closest(".sp-container") === owner) activate(binding);
    };
    panel.addEventListener("focusin", activateOwnPanel);
    panel.addEventListener("pointerdown", activateOwnPanel);
    panel.addEventListener("keydown", event => {
        const target = event.target;
        if (event.key !== "Escape" || event.defaultPrevented || !(target instanceof Element) ||
            target.closest("[data-sp-panel-kind]") !== panel || target.closest(".sp-container") !== owner ||
            !connected(binding) || !isOpen(binding)) return;
        event.preventDefault();
        event.stopPropagation();
        close(binding, true);
    });
}

export function togglePreviewPanel(event: Event, kind: PanelKind): void {
    const trigger = event.currentTarget;
    if (!(trigger instanceof HTMLElement)) return;
    const owner = trigger.closest<HTMLElement>(".sp-container");
    const binding = owner && owners.get(owner)?.[kind];
    if (!binding || !connected(binding) || (trigger !== binding.opener && trigger !== binding.closer)) return;
    if (trigger === binding.closer || isOpen(binding)) {
        close(binding, true);
        return;
    }
    binding.panel.style.display = "flex";
    binding.panel.setAttribute("aria-hidden", "false");
    binding.opener.setAttribute("aria-expanded", "true");
    activate(binding);
    binding.closer.focus({preventScroll: true});
}

/** Source navigation keeps the original card focus and exact-index scroll path. */
export function closePanelForNavigation(trigger: HTMLElement): void {
    const panel = trigger.closest<HTMLElement>("[data-sp-panel-kind]");
    const binding = panel && panels.get(panel);
    if (!binding || trigger.closest(".sp-container") !== binding.owner) return;
    close(binding, false);
}
