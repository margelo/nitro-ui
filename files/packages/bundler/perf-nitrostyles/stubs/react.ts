// Minimal React stub so nitro-ui-css hooks can be invoked outside a renderer for benchmarking.
export function createContext<T>(value: T) {
  return { _v: value, Provider: (props: { children?: unknown }) => props.children }
}
export function useContext<T>(ctx: { _v: T }): T {
  return ctx._v
}
export function useSyncExternalStore<T>(_subscribe: unknown, getSnapshot: () => T): T {
  return getSnapshot()
}
export function useMemo<T>(fn: () => T): T {
  return fn()
}
export function useCallback<T>(fn: T): T {
  return fn
}
export function useState<T>(initial: T) {
  return [initial, () => {}] as const
}
export function useReducer<T>(_r: unknown, initial: T) {
  return [initial, () => {}] as const
}
export function useEffect() {}
export function useLayoutEffect() {}
export function useInsertionEffect() {}
export function useRef<T>(value: T) {
  return { current: value }
}
export function createElement(type: unknown, props: unknown) {
  return { type: type, props: props }
}
export const Fragment = Symbol('Fragment')
export default { createContext, useContext, useSyncExternalStore, useMemo, useCallback, useState, useReducer, useEffect, useLayoutEffect, useInsertionEffect, useRef, createElement, Fragment }
