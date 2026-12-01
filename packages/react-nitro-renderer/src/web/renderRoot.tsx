import { createElement, type ComponentType, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { RootContext } from '../contexts/RootContext'
import { RootLayoutContext } from '../contexts/RootLayoutContext'
import type { ViewController as ViewControllerSpec } from '../specs/ViewController.nitro'
import { Application, ViewController, Window } from './root/root'
import { installStyleSheet } from './styleSheet'

function requestLayout(): void {}

/** Renders a React element into a view controller's root view with react-dom. */
export function renderRoot(reactElement: ReactElement, rootViewController: ViewControllerSpec): void {
  if (rootViewController instanceof ViewController === false) throw new TypeError('Expected a view controller created on the web.')
  installStyleSheet()
  const root = createRoot(rootViewController.view.element, {
    identifierPrefix: 'surface-',
    onUncaughtError(error, info) {
      console.error('React Nitro Renderer Error:', error, info)
    },
    onCaughtError(error, info) {
      console.error('React Nitro Renderer Caught Error:', error, info)
    },
    onRecoverableError(error, info) {
      console.error('React Nitro Renderer Recoverable Error:', error, info)
    },
  })
  root.render(
    <RootContext.Provider value={rootViewController}>
      <RootLayoutContext.Provider value={requestLayout}>
        {reactElement}
      </RootLayoutContext.Provider>
    </RootContext.Provider>,
  )
}

/**
 * Registers the component rendered in the application window.
 * @param App The application's root React component.
 */
export function registerApp(App: ComponentType): void {
  Application.registerRoot((scene) => {
    const controller = new ViewController()
    controller.view.setBackgroundColor(0xffffffff)
    renderRoot(createElement(App), controller)
    return new Window(scene, controller)
  })
}
