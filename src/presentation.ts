// Renderer-neutral properties. Specialized web content remains in its renderer.
export interface ActionPresentation {
    title?: string
    icon?: string
    color?: string
    background?: string
    params?: Record<string, string>
    layout?: {
        kind: 'group'
        start: string
        middle?: string
        end: string
    }
}

export function actionHeaderPresentation(action: ActionPresentation) {
    return {
        title: action.title,
        icon: action.icon ?? 'gear',
        color: action.color ?? 'white',
        background: action.background ?? 'darkgray',
    };
}
