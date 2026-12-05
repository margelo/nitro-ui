/** Something that can lay out its subtree again, such as a window's root view or a list's cells. */
export interface LayoutRoot {
  relayout(): void
}

const roots = new Set<WeakRef<LayoutRoot>>()

export function addLayoutRoot(root: LayoutRoot): void {
  roots.add(new WeakRef(root))
}

/**
 * Lays out every root again after a change the renderer can't see, such as a web font finishing loading.
 * Measured views must mark their nodes dirty first.
 */
export function relayoutAll(): void {
  for (const reference of [...roots]) {
    const root = reference.deref()
    if (root === undefined) {
      roots.delete(reference)
      continue
    }
    root.relayout()
  }
}
