import type { BundlerPluginFactory } from '../../../src/bundle'

type Options = { files: string[]; order?: 'pre' | 'post'; hook?: 'buildStart' | 'generateBundle' }

function source(fileName: string): string | Uint8Array {
  return fileName.endsWith('.png') ? new Uint8Array([0x89, 0x50, 0x4e, 0x47]) : `<!-- ${fileName} -->`
}

const emitter: BundlerPluginFactory = (_context, options) => {
  const { files, order, hook } = options as Options
  function emit(this: { emitFile: (file: { type: 'asset'; fileName: string; source: string | Uint8Array }) => string }) {
    for (const fileName of files) this.emitFile({ type: 'asset', fileName: fileName, source: source(fileName) })
  }
  if (hook === 'buildStart') return { name: 'emitter', buildStart: emit }
  return { name: 'emitter', generateBundle: order === undefined ? emit : { order: order, handler: emit } }
}

export default emitter
