import { splitStaticFramework } from './packages/bundler/src/staticFramework'
import { runInNewContext } from 'node:vm'

const entry = 'packages/bundler/probe-entry.js'
const options = { mode: 'production', platform: 'android' }
const { app, framework } = await splitStaticFramework(entry, options)
const saved = []
class SpyMap extends Map {
  set(name, value) {
    if (name === 'MyCart') saved.push(value)
    return super.set(name, value)
  }
}
const context = { Map: SpyMap }
runInNewContext(framework, context)
runInNewContext(app, context)
context.NitroExample.inspect(['cache contents'])
console.log('Production handler writes (expected 0)', saved.length)
for (const handler of saved) {
  const result = handler()
  console.log('Captured data', result)
}
if (saved.length > 0) process.exitCode = 1
