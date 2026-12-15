#!/usr/bin/env -S bun --no-env-file
// NitroUI reads the .env files of each build mode itself.

if (process.versions.bun) {
  await import('./cli.ts')
} else {
  console.error('NitroUI requires Bun. This command was launched with Node.js.')
  console.error('Install Bun from https://bun.com/docs/installation')
  console.error('Run `bun install` in your app directory, then use `bun run nitro-ui <command>`.')
  process.exitCode = 1
}
