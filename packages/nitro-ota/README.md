# nitro-ota

Native over-the-air (OTA) update engine and TypeScript SDK for NitroUI on iOS and Android.

## Features

- **Shared C++20 native core**: RFC 8032 Ed25519 signature verification, SHA-256/512 hashing, Hermes `.hbc` header validation, streaming `NOTAPAT1` (`bsdiff-zlib`) binary patching, gzip decompression (OS `-lz` only), and mmap-safe write-once content-addressed storage.
- **Automatic crash recovery**: Persisted boot attempt counter (prevents native crash loops), bounded 2-step boot and mount fallback (`staged -> active -> previousHealthy -> embedded`), uncaught error interception, 12-second unconfirmed launch watchdog, and emergency revocation.
- **Pluggable `UpdateDriver` seam**: Ships with `CallstackOTADriver` (for the Callstack OTA platform and CLI, with signed CDN-first `catalog.json`, `If-None-Match` / `304`, key rotation, per-scope replay protection, deterministic rollouts, and downgrade protection). Drivers for EAS Update (`expo-updates`) and Hot Updater (`gronxb/hot-updater`) are coming soon on top of the same `OTAClient` and native C++ store.

## Installation

```sh
bun add nitro-ota
```

Enable full-surface static framework compilation and OTA artifact archiving in `app.json`:

```json
{
  "ota": {
    "enabled": true
  }
}
```

Rebuild the native iOS and Android projects so `nitro-ota` is linked and `fingerprint.json` is embedded in release builds. See the full guide in [`docs/content/docs/ota-updates.mdx`](../../docs/content/docs/ota-updates.mdx).

## Tests

```sh
bun --cwd packages/nitro-ota test
bun --cwd packages/nitro-ota run typecheck
```
