import { readWidgetDeclarations, widgetsSwiftSource } from '../packages/nitro-ui-cli/src/widgets'

const files = process.argv.slice(2).map((file) => `${process.cwd()}/${file}`)
const declarations = await readWidgetDeclarations(files)
console.log('declarations:', declarations.map((d) => `${d.kind} params=${(d.parameters ?? []).length} recs=${(d.recommendations ?? []).length}`).join('; '))
const source = widgetsSwiftSource(declarations, false, [])
await Bun.write(process.env.OUT!, source)
console.log('wrote', process.env.OUT, source.length, 'chars')
