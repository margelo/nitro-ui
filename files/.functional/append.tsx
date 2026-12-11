
// ---- functional test appended after the fake host from nitro-ui-css.test.tsx ----
{
  const proto: any = FakeView.prototype
  const origAppend = proto.appendChild
  const origInsert = proto.insertBefore
  const origRemove = proto.removeChild
  proto.appendChild = function (child: any) { origAppend.call(this, child); if (child instanceof FakeView) (child as any).parent = this }
  proto.insertBefore = function (child: any, before: any) { origInsert.call(this, child, before); if (child instanceof FakeView) (child as any).parent = this }
  proto.removeChild = function (child: any) { origRemove.call(this, child); if (child instanceof FakeView) (child as any).parent = undefined }
}

if (typeof (globalThis as any).requestAnimationFrame !== 'function') {
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    value: (cb: (t: number) => void) => setTimeout(() => cb(performance.now()), 16),
    configurable: true,
    writable: true,
  })
}

let currentHost: any
function freshHost() {
  if (currentHost !== undefined) { try { currentHost.unmount() } catch {} }
  const controller = new FakeViewController()
  controller.setSafeAreaInsets({ top: 44, right: 0, bottom: 34, left: 0 })
  currentHost = mountApp({ window: new FakeWindow({ width: 390, height: 844 }), controller: controller })
  return currentHost
}

;(globalThis as any).__harness = {
  render: async (element: any) => {
    const host = freshHost()
    host.render(element)
    return {
      rerender: async (next: any) => { host.render(next) },
      unmount: async () => { host.render(null) },
    }
  },
  waitFor: async (cb: () => any, opts: { timeout?: number } = {}) => {
    const deadline = performance.now() + (opts?.timeout ?? 1000)
    for (;;) {
      try { return await cb() } catch (error) { if (performance.now() >= deadline) throw error }
      await new Promise((r) => setTimeout(r, 20))
    }
  },
}

const styling = await import('./styling-copy')

function snapshotCards(): any[] {
  const out: any[] = []
  for (const v of createdViews) {
    if (v.children.length !== 2) continue
    const label = v.children[0]
    const bar = v.children[1]
    if (!(label instanceof FakeLabel) || label.text === undefined || !label.text.startsWith('Card ')) continue
    out.push({
      title: label.text,
      bg: v.backgroundColor, radius: v.cornerRadius,
      layout: layoutPropsByNode.get(v.layoutNodePtr) ?? {},
      label: { color: label.color, fontSize: label.fontSize, fontWeight: label.fontWeight },
      bar: { bg: bar?.backgroundColor, radius: bar?.cornerRadius, layout: layoutPropsByNode.get(bar?.layoutNodePtr ?? -1) ?? {} },
    })
  }
  out.sort((a, b) => a.title.localeCompare(b.title))
  return out
}

const snapshots: Record<string, any[]> = {}

it('css-mount-raw verify passes', async () => {
  const s = await styling.prepareCssMount('raw')
  await s.run()
  s.verify()
  snapshots.raw = snapshotCards()
  console.log('RAW cards mounted:', snapshots.raw.length)
  expect(snapshots.raw.length).toBe(128)
})

it('css-mount-compiled verify passes', async () => {
  const s = await styling.prepareCssMount('compiled')
  await s.run()
  s.verify()
  snapshots.compiled = snapshotCards()
  console.log('COMPILED cards mounted:', snapshots.compiled.length)
  expect(snapshots.compiled.length).toBe(128)
})

it('raw and compiled cards set equivalent native properties', () => {
  const raw = snapshots.raw ?? []
  const compiled = snapshots.compiled ?? []
  expect(raw.length).toBe(128)
  expect(compiled.length).toBe(128)
  let diffs = 0
  for (let i = 0; i < Math.min(raw.length, compiled.length); i++) {
    const a = JSON.stringify(raw[i])
    const b = JSON.stringify(compiled[i])
    if (a !== b) {
      if (diffs < 4) console.log(`DIFF ${raw[i].title}\n raw=${a}\n cmp=${b}`)
      diffs++
    }
  }
  console.log('EQUIVALENCE diffs:', diffs, 'of', raw.length)
  expect(diffs).toBe(0)
})

it('css-theme-switch verify passes', async () => {
  const s = await styling.prepareCssThemeSwitch()
  await s.run()
  await s.verify()
  console.log('THEME switch verified')
})
