# React Nitro DevTools

Browser DevTools for Debug builds. The dev server started by `bun run start` serves them at `http://localhost:8081/devtools/`. Press `j` in the dev server to open them. Apps need no setup: the dev client connects them.

- **Console** shows app logs with source-mapped stack traces, and evaluates JavaScript in the app.
- **Components** is the React DevTools component tree with props, hooks and state. It opens a component's source file in your editor.
- **Native Views** reads the live UIKit or Android view hierarchy: classes, frames, colors and text, with a wireframe you can click.
- **Navigation** graphs the screens a `NavigationContainer` from `react-nitro-navigation` has visited, with its stack and action log. It can navigate, go back and pop to the top.
- **Network** lists `fetch` requests with headers, bodies and timing, and copies them as cURL.
- **MMKV Storage** lists the MMKV stores the app opens. You can edit, add and delete keys.

Several apps can connect at once. Pick one in the header. Console and network history stays across reloads unless you turn off Preserve log.

## How it works

The dev client in `react-nitro-bundler` imports `react-nitro-devtools/agent` before React Refresh and the app bundle. The agent installs React DevTools' global hook, wraps `console` and `fetch`, and notices MMKV stores as the app opens them. It connects to `/devtools/agent` on the dev server. The dashboard connects to `/devtools/socket`, and the dev server relays between them and keeps history for each device. Native Views and the device name come from `DevInspector` in `react-nitro-dev`.

Release builds do not load the dev client, so they include none of this.
