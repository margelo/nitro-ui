import { addConsoleWarningAndErrorListener } from 'react-nitro-runtime/internal'
import { DevErrors } from 'react-nitro-dev'

/** Shows console warnings and errors in the app. */
export function installErrors(serverURL: string) {
  DevErrors.configure(serverURL)
  const removeListener = addConsoleWarningAndErrorListener((level, message, stack) => {
    // V8 and Hermes frames start with `at`; Safari and Firefox frames are `name@file:line:column`.
    const context = /\n\s+at /.test(message) || /\n\s*(?:[^@\s]*|(?:global|module|eval) code)@.*:\d+:\d+$/m.test(message) ? '' : stack
    DevErrors.show(context === '' ? message : `${message}\n${context}`, level === 'warn' ? 'Console Warning' : 'Console Error')
  })

  return () => {
    removeListener()
    DevErrors.hide()
  }
}
