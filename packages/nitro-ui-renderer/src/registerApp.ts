import 'nitro-ui-runtime'
import { createElement, type ComponentType } from 'react'
import { Application, ViewController, Window } from './hybrids'
import { renderRoot } from './renderRoot'

/**
 * Registers the component rendered in each application window.
 * Installs the runtime globals and owns the default native window setup.
 * @param App The application's root React component.
 * @see {@linkcode renderRoot} for applications that create their own native windows.
 * @example
 * registerApp(App)
 */
export function registerApp(App: ComponentType): void {
  Application.registerRoot((scene) => {
    const controller = new ViewController()
    controller.view.setBackgroundColor(0xffffffff)
    const window = new Window(scene, controller)
    const element = createElement(App)
    renderRoot(element, controller, window)
    return window
  })
}
