import {Colors} from "~/colors";
import {actions, renderToggleSetAction} from "~/actions";
import type {ToggleSetParameters} from "~/actions";

export default {
    icon: '',
    background: Colors.Blue,
    render(container: HTMLElement, params: ToggleSetParameters) {
        container.classList.add('sp-bluetooth-action');
        return renderToggleSetAction(actions['bluetooth.set'], 'Bluetooth', params)
    }
}
