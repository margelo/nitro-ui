# NitroUI example remote

A Module Federation remote for the example app's **Remote module** screen. It exposes `./Greeting`, a component that uses the host's React, renderer views, gestures and appearance, with its own image and font. The [nitro-ui-mf README](../../packages/nitro-ui-mf/README.md) describes remotes.

## Run it

Serve the remote on port 8082:

```sh
bun run --cwd apps/example-remote start
```

`nitro-ui-mf start` builds the remote when a host first asks for it, and rebuilds it when a file changes. Run the example app in Debug, for example with `bun run dev` at the repository root and the app from Xcode, and open **Remote module**. On Android, forward the port first:

```sh
adb reverse tcp:8082 tcp:8082
```

Edit `src/Greeting.tsx` while the screen is open. The remote reloads in place and keeps its tap count.

## Release hosts

Release hosts only run signed remotes, and the example app has no key. To try one, create a key pair as the nitro-ui-mf README shows and keep both keys in `keys/`, which git ignores. Add the public key to the example app's nitro-ui-mf options. Its path starts at the example app:

```json
"signing": { "publicKey": "../example-remote/keys/public.pem", "verify": "lax" }
```

`"verify": "lax"` keeps unsigned Debug remotes from `bun run start` working. Then serve Hermes bytecode signed with the private key:

```sh
bun run --cwd apps/example-remote start:release --private-key keys/private.pem
```

Android Release builds block plain HTTP, so serve the remote over HTTPS for them.
