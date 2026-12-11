import type * as BlobModule from '../../../../packages/nitro-networking/src/Blob'
import type { JsPerformanceArea } from '../case'

type Module = typeof BlobModule

const bytes = new Uint8Array(4096).map((_, index) => index % 251)
const text = 'A line of text with an emoji 🙂 and some accents: déjà vu.\n'.repeat(16)

const area: JsPerformanceArea<Module> = {
  module: 'packages/nitro-networking/src/Blob.ts',
  cases: [
    {
      name: 'Blob from text and bytes, sliced',
      calls: 200_000,
      prepare: (module) => () => {
        void new module.Blob(['header ', bytes.subarray(0, 256)], { type: 'application/octet-stream' }).slice(4, 200).size
      },
    },
    {
      name: 'File of 4 KB, read as text',
      calls: 50_000,
      prepare: (module) => () => {
        void new module.File([text, bytes], 'notes.txt', { type: 'text/plain', lastModified: 0 }).text()
      },
    },
  ],
}

export default area
