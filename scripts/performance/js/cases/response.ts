import type * as ResponseModule from '../../../../packages/nitro-networking/src/Response'
import type { JsPerformanceArea } from '../case'

type Module = typeof ResponseModule

const json = JSON.stringify({ json: { id: 3, name: 'Earth', tags: ['blue', 'wet'], moons: [{ name: 'Moon', radius: 1737.4 }] } })
const boundary = '----NitroFormBoundaryPerformance'
const file = 'x'.repeat(4096)
// A body as a browser or NitroUI encodes a form with three fields and a 4 KB file.
const multipart = [
  ...['caption', 'tags', 'tags'].map((name, index) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\nvalue ${index}\r\n`),
  `--${boundary}\r\nContent-Disposition: form-data; name="photo"; filename="earth.bin"\r\nContent-Type: application/octet-stream\r\n\r\n${file}\r\n`,
  `--${boundary}--\r\n`,
].join('')

const area: JsPerformanceArea<Module> = {
  module: 'packages/nitro-networking/src/Response.ts',
  cases: [
    {
      name: 'Response from a string, read as JSON',
      calls: 100_000,
      prepare: (module) => () => {
        void new module.Response(json, { headers: { 'content-type': 'application/json' } }).json()
      },
    },
    {
      name: 'Multipart body with a 4 KB file, parsed by formData()',
      calls: 20_000,
      prepare: (module) => () => {
        void new module.Response(multipart, { headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } }).formData()
      },
    },
  ],
}

export default area
