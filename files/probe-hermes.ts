import { compilerVersion } from './scripts/hermesCompilers'
import { publishedIntegrity } from './scripts/releaseRegistry'
const version = await compilerVersion()
const manifest = await Bun.file('packages/nitro-hermes/compilers/linux-x64/package.json').json()
const name: string = manifest.name
const integrity = await publishedIntegrity(name, version)
console.log(`PACKAGE ${name}`)
console.log(`COMPUTED_VERSION ${version}`)
console.log(`PUBLISHED_INTEGRITY ${integrity === undefined ? 'undefined' : 'present'}`)
const res = await fetch(`https://registry.npmjs.org/${name}`)
console.log(`REGISTRY_HTTP ${res.status}`)
if (res.ok) {
  const doc: any = await res.json()
  const versions = Object.keys(doc.versions ?? {})
  console.log(`REGISTRY_VERSION_COUNT ${versions.length}`)
  console.log(`REGISTRY_LATEST ${doc['dist-tags']?.latest}`)
  console.log(`COMPUTED_IN_REGISTRY ${versions.includes(version)}`)
  const pin = version.split('.b')[0]
  console.log(`SAME_HERMES_PIN_VERSIONS ${versions.filter(v => v.startsWith(pin)).join(',') || 'none'}`)
}
