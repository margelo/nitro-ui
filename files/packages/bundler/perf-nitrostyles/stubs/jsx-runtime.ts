export const Fragment = Symbol('Fragment')
export function jsx(type: unknown, props: unknown) {
  return { type: type, props: props }
}
export const jsxs = jsx
