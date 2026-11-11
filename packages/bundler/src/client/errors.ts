import { addConsoleListener } from 'react-nitro-runtime'
import type { DevErrors } from 'react-nitro-dev'

/** Shows console warnings and errors in the app. */
export function installErrors(view: DevErrors, serverURL: string) {
  view.configure(serverURL)
  const removeListener = addConsoleListener((level, message, stack) => {
    const context = /\n\s+at /.test(message) ? '' : stack
    view.show(context === '' ? message : `${message}\n${context}`, level === 'warn' ? 'Console Warning' : 'Console Error')
  })

  return () => {
    removeListener()
    view.hide()
  }
}
