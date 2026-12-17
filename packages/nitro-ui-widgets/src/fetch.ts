// Installs `fetch`, `Headers`, `AbortController` and `ReadableStream` in the widget extension.
// Importing this module makes the bundle reach nitro-networking, so `nitro-ui prepare` adds `.networking`
// to the extension's runtime modules. Widgets that don't fetch keep the extension smaller.
import 'nitro-networking/globals'
