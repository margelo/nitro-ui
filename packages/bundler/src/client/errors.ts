import { addConsoleWarningAndErrorListener } from 'react-nitro-runtime/internal'
import { DevErrors } from 'react-nitro-dev'

/** Shows console warnings and errors in the app. */
export function installErrors(serverURL: string) {
  DevErrors.configure(serverURL)
  const removeListener = addConsoleWarningAndErrorListener((level, message, stack) => {
    const context = /\n\s+at /.test(message) ? '' : stack
    DevErrors.show(context === '' ? message : `${message}\n${context}`, level === 'warn' ? 'Console Warning' : 'Console Error')
  })

  return () => {
    removeListener()
    DevErrors.hide()
  }
}
