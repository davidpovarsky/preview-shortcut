type MountState = 'active' | 'superseded' | 'destroyed';

const owners = new WeakMap<Element, PreviewMount>();

/** Ownership belongs to an actual node, never to a selector string. */
export class PreviewMount {
    private state: MountState = 'active';
    private renderedNodes: Node[] = [];

    constructor(
        readonly element: Element,
        private readonly invalidate: () => void,
    ) {
        owners.get(element)?.supersede();
        owners.set(element, this);
    }

    private ownsElement(): boolean {
        return this.state === 'active' && owners.get(this.element) === this;
    }

    isCurrent(): boolean {
        return this.ownsElement() && this.element.isConnected;
    }

    assertActive(): void {
        if (!this.ownsElement()) {
            throw new Error('[preview-shortcut] This preview is ' + this.state
                + ' and no longer owns its target. Create a new ShortcutPreview.');
        }
        if (!this.element.isConnected) {
            throw new Error('[preview-shortcut] This preview target is detached. Mount a new preview for a replacement element.');
        }
    }

    private supersede(): void {
        if (this.state !== 'active') return;
        this.state = 'superseded';
        this.invalidate();
        this.renderedNodes = [];
    }

    /** Called in render's finally block, including a partial failed render. */
    captureRenderedNodes(): void {
        if (this.ownsElement()) this.renderedNodes = Array.from(this.element.childNodes);
    }

    destroy(): void {
        if (this.state === 'destroyed') return;
        const ownsElement = owners.get(this.element) === this;
        this.state = 'destroyed';
        this.invalidate();
        if (ownsElement) {
            owners.delete(this.element);
            // A host may already have replaced these nodes. Preserve its new
            // content, and never clear a newer preview owner's container.
            for (const node of this.renderedNodes) {
                if (node.parentNode === this.element) this.element.removeChild(node);
            }
        }
        this.renderedNodes = [];
    }
}

export function resolvePreviewTarget(selector: string): Element {
    const element = document.querySelector(selector);
    if (!element) throw new Error("[preview-shortcut] Selector '" + selector + "' selects nothing.");
    return element;
}
