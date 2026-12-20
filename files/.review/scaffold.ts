import { createModule } from '../packages/nitro-ui-cli/src/createModule'
const root = process.argv[2]
if (root === undefined) throw new Error('missing root')
await createModule(root, 'Greeter', false)
