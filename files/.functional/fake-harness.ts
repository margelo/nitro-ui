export { expect } from 'bun:test'
export async function render(element: unknown): Promise<any> {
  return (globalThis as any).__harness.render(element)
}
export async function waitFor(cb: () => any, opts?: { timeout?: number }): Promise<any> {
  return (globalThis as any).__harness.waitFor(cb, opts)
}
