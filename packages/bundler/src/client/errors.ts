import { addConsoleWarningAndErrorListener, addIgnoreAllLogsListener, isLogIgnored } from 'nitro-ui-runtime/internal'
import { DevErrors } from 'nitro-ui-dev'

/** Shows console warnings and errors in the app. */
export function installErrors(serverURL: string) {
  DevErrors.configure(serverURL)
  const removeListener = addConsoleWarningAndErrorListener((level, message, stack) => {
    if (isLogIgnored(message)) return
    const context = /\n\s+at /.test(message) ? '' : stack
    DevErrors.show(context === '' ? message : `${message}\n${context}`, level === 'warn' ? 'Console Warning' : 'Console Error')
  })

  const removeIgnoreAllListener = addIgnoreAllLogsListener((ignoreAll) => {
    if (ignoreAll) DevErrors.hide()
  })

  return () => {
    removeListener()
    removeIgnoreAllListener()
    DevErrors.hide()
  }
}
