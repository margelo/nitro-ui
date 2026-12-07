import 'nitro-ui-runtime'
import { Platform } from 'nitro-ui-core'
import { createElement, type ComponentType } from 'react'
import { Application, ViewController, Window } from './hybrids'
import { renderAppRoot, renderRoot } from './renderRoot'
import * as AppWindowBinding from './specs/AppWindowFactory.nitro'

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
    if (Platform.OS === 'ios') {
      return AppWindowBinding.AppWindowFactory.create(scene, (controller) => {
        const element = createElement(App)
        return renderAppRoot(element, controller)
      })
    }
    const controller = new ViewController()
    controller.view.setBackgroundColor(0xffffffff)
    const element = createElement(App)
    renderRoot(element, controller)
    return new Window(scene, controller)
  })
}
