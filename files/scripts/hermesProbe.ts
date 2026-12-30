const entry = new URL('../packages/nitro-hermes/src/index.ts', import.meta.url).pathname
for (const [p, a] of [['win32','arm64'],['win32','x64'],['linux','arm64'],['freebsd','x64']]) {
  const script = `Object.defineProperties(process, { platform: { value: '${p}' }, arch: { value: '${a}' } }); try { const m = await import(${JSON.stringify(entry)}); console.log('OK', m.shermesPath) } catch (e) { console.log('ERR', e.message) }`
  const child = Bun.spawn([process.execPath, '-e', script], { stdout: 'pipe', stderr: 'pipe' })
  const out = await new Response(child.stdout).text()
  const err = await new Response(child.stderr).text()
  console.log(`PROBE ${p}-${a}: ${out.trim()} ${err.trim().slice(0,200)}`)
}
