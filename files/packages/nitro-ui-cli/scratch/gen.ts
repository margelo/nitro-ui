import { readWidgetDeclarations, widgetsSwiftSource } from '../src/widgets'

const [out, ...files] = process.argv.slice(2)
if (out === undefined || files.length === 0) throw new Error('usage: gen.ts <out.swift> <widget files...>')
const declarations = await readWidgetDeclarations(files)
await Bun.write(out, widgetsSwiftSource(declarations))
console.log(`wrote ${out}: ${declarations.length} widgets, parameters: ${declarations.map((d) => (d.parameters ?? []).length).join(',')}`)
