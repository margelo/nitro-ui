// TODO: Import `SharedValue` from Reanimated once it supports React Nitro.
export interface SharedValue<Value = unknown> {
  value: Value
  get(): Value
  set(value: Value | ((value: Value) => Value)): void
}
