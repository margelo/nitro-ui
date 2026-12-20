import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadPublicEnv } from 'nitro-ui-bundler/env'
import { writeXcodeSettings, xcodeSettingsFile } from '../src/xcodeSettings'

const expectedPath = process.argv[2]
const root = mkdtempSync(join(tmpdir(), 'xcconfig-probe-'))
writeFileSync(join(root, 'app.json'), '{ "name": "App" }')
mkdirSync(join(root, '.nitro'), { recursive: true })
writeFileSync(join(root, '.env'), [
  'NITRO_PUBLIC_FILE_URL=file:///var/mobile/data',
  'NITRO_PUBLIC_PATH=a////b',
  'NITRO_PUBLIC_PROTO_REL=//cdn.example.com/x',
  'NITRO_PUBLIC_TRAIL_SLASHES=http://x.com//',
  'NITRO_PUBLIC_MID_BACKSLASH=C:\\Data\\x',
  'NITRO_PUBLIC_SEPARATOR=\\',
  'NITRO_PUBLIC_DIR=C:\\Data\\',
  'NITRO_PUBLIC_STAR=a/*b*/c',
  'NITRO_PUBLIC_API_URL=https://api.example.com/v1',
  'NITRO_PUBLIC_LAST=end',
].join('\n') + '\n')
writeFileSync(join(root, '.env.development'), [
  'NITRO_PUBLIC_FILE_URL=file:///dev//x///',
  'NITRO_PUBLIC_DEV_DIR=D:\\',
  'NITRO_PUBLIC_DEV_OK=yes',
].join('\n') + '\n')
const production = Object.fromEntries(loadPublicEnv(root, 'production', undefined))
const development = Object.fromEntries(loadPublicEnv(root, 'development', undefined))
writeFileSync(expectedPath, JSON.stringify({ production, development }, null, 2))
await writeXcodeSettings(root, undefined)
console.log(join(root, xcodeSettingsFile))
