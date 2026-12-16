import type * as FormDataModule from '../../../../packages/nitro-networking/src/FormData'
import type { JsPerformanceArea } from '../case'

type Module = typeof FormDataModule

const names = Array.from({ length: 20 }, (_, index) => `field${index % 10}`)

const area: JsPerformanceArea<Module> = {
  module: 'packages/nitro-networking/src/FormData.ts',
  cases: [
    {
      name: 'FormData with 20 fields, set, getAll and iterated',
      calls: 50_000,
      prepare: (module) => () => {
        const form = new module.FormData()
        for (const [index, name] of names.entries()) form.append(name, `value ${index}`)
        form.set('field3', 'replaced')
        void form.getAll('field5').length
        let count = 0
        for (const entry of form) count += entry[0].length
        void count
      },
    },
  ],
}

export default area
