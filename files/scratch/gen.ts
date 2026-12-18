import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { readWidgetDeclarations, widgetsSwiftSource } from '../packages/nitro-ui-cli/src/widgets'

const out = process.argv[2]!
await mkdir(out, { recursive: true })
const cases: Record<string, string[]> = {
  staticOnly: ['apps/widgets-example/widgets/Agenda.widget.tsx'],
  example: ['apps/widgets-example/widgets/Agenda.widget.tsx', 'apps/widgets-example/widgets/Week.widget.tsx'],
  alltypes: ['apps/widgets-example/widgets/Agenda.widget.tsx', 'scratch/AllTypes.widget.tsx'],
  keywords: ['scratch/Keywords.widget.tsx'],
  members: ['scratch/Members.widget.tsx'],
}
for (const [name, files] of Object.entries(cases)) {
  try {
    const declarations = await readWidgetDeclarations(files.map((file) => resolve(file)))
    await writeFile(join(out, `${name}.swift`), widgetsSwiftSource(declarations))
    console.log(`generated ${name}`)
  } catch (error) {
    console.log(`GENERATE FAILED ${name}: ${String(error)}`)
  }
}
