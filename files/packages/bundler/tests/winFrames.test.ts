import { expect, mock, test } from 'bun:test'
import { win32 } from 'node:path'

mock.module('node:path', () => ({ ...win32, default: win32, win32 }))

test('windows host: library frame internal, app frame shown in overlay', async () => {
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
  expect(summary.frames).toEqual([
    { file: 'react/cjs/react.development.js', internal: true },
    { file: 'src/App.tsx', internal: false },
  ])
  expect(summary.source).toBe('src/App.tsx')
  expect(result.message).toContain('src/App.tsx:1:1')
  expect(summary.editor).toBe('C:\\app\\src\\App.tsx:1:1')
})
