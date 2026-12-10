// Installs `fetch`, `Headers`, `AbortController` and `ReadableStream` in the widget extension.
// Importing this module makes the bundle reach nitro-networking, so `nitro-ui prepare` links it
// into the extension. Widgets that don't fetch keep the extension smaller.
import { installNetworkingGlobals } from 'nitro-networking/installNetworkingGlobals'

installNetworkingGlobals()
