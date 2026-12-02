#!/usr/bin/env bun

if (process.versions.bun) {
  await import('./cli.ts')
} else {
  console.error('nitro-ui-mf requires Bun. This command was launched with Node.js.')
  console.error('Install Bun from https://bun.com/docs/installation')
  console.error('Then run `bun run nitro-ui-mf <command>`.')
  process.exitCode = 1
}
