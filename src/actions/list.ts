import {renderActionHeader, renderTreeItem, renderTreeItems} from "~/render";
import {actions} from "~/actions";
import {renderUnstyledValue} from "~/value";
import {dictionaryRowPresentation} from "~/dictionary-value";

import {Colors} from "~/colors";
import {renderClass, renderElement} from "~/element";

interface ListParameters {
    WFItems: unknown[]
}

export default {
    title: 'List',
    background: Colors.Orange,
    icon: 'list_bullet',
    render: (container: HTMLElement, params: ListParameters) => {
        if (!Array.isArray(params.WFItems)) {
            // The existing action fallback retains an unsupported parameter shape.
            throw new TypeError('List items must be an array');
        }
        const action = renderElement();
        const header = renderActionHeader(actions['list']);
        action.appendChild(header);
        const list = renderClass('sp-action-list-content');
        const ul = renderElement('ul');
        for (const [index, item] of params.WFItems.entries()) {
            const li = renderElement('li');
            if (typeof item === 'string') {
                li.appendChild(renderUnstyledValue(item, ''));
            } else {
                // Lists and dictionaries use the same original typed field cells.
                // Keep unknown fields (including an unexpected key) with their row.
                const row = dictionaryRowPresentation(item);
                if (row.raw || row.hasKey) {
                    li.appendChild(renderElement('div', {
                        className: 'sp-value sp-unstyled-value sp-raw-value',
                        textContent: JSON.stringify(item, null, 2) ?? String(item),
                    }));
                } else if (row.children !== undefined) {
                    const summary = renderClass('tree-row',
                        renderElement('div', {className: 'fade', textContent: `Item ${index + 1}`}),
                        renderElement('div', {textContent: row.type}),
                        renderElement('div', {className: 'fade', textContent: `${row.children.length} items`}),
                    );
                    li.appendChild(renderClass('treeview',
                        renderTreeItem([summary], ...renderTreeItems(row.children)),
                    ));
                } else {
                    li.appendChild(renderUnstyledValue(row.value, 'List Item'));
                }
            }
            ul.appendChild(li);
        }
        const itemsSize = params.WFItems.length;
        const footer = renderElement('div', {
            className: 'sp-action-list-footer',
            innerText: itemsSize + ' item' + (itemsSize === 1 ? '' : 's')
        })

        list.appendChild(ul);
        list.appendChild(footer);
        action.appendChild(list);

        action.appendChild(renderElement('br'));

        return action;
    }
}
