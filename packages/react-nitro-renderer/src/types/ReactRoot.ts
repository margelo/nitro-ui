import type { View } from "../specs/View.nitro";

export type ReactRoot = {
  rootView: View
  clear(): void
}