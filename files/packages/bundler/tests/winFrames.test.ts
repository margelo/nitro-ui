import { expect, mock, test } from 'bun:test'
import { win32 } from 'node:path'

mock.module('node:path', () => ({ ...win32, default: win32, win32 }))

async function run() {
  const { SourceMaps } = await import('../src/sourceMaps')
  const maps = new SourceMaps('C:\\app')
  const script = maps.add('react()\napp()', {
    version: 3, names: [],
    sources: ['C:/app/node_modules/react/cjs/react.development.js', 'C:/app/src/App.tsx'],
    sourcesContent: ['throw new Error("react")', 'export function App() { throw new Error("app") }'],
    mappings: 'AAAA;ACAA',
  })
  const url = script.split('sourceURL=')[1]!
  const result = await maps.symbolicate(`Error: boom\n    at render (${url}:1:1)\n    at App (${url}:2:1)`)
  const summary = {
    message: result.message,
    frames: result.frames.map((f) => ({ file: f.file, internal: f.internal })),
    source: result.source?.fileName,
    editor: result.source ? maps.editorFile(result.source.editorLocation) : null,
  }
  console.log('RESULT ' + JSON.stringify(summary))
  return summary
}

test('windows host: react frame internal, app frame not internal', async () => {
  const summary = await run()
  expect(summary.frames).toEqual([
    { file: 'react/cjs/react.development.js', internal: true },
    { file: 'src/App.tsx', internal: false },
  ])
})

test('windows host: overlay source is the app file', async () => {
  const summary = await run()
  expect(summary.source).toBe('src/App.tsx')
  expect(summary.message).toContain('src/App.tsx:1:1')
})

test('windows host: editor link keeps native absolute path', async () => {
  const summary = await run()
  expect(summary.editor).toBe('C:\\app\\src\\App.tsx:1:1')
})
