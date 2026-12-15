export async function load() {
  const lazy = await import('./lazy')
  return lazy.value
}
