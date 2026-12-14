const bundleRanAt = performance.now()
let windowCreatedAt = bundleRanAt

/** Records when the window that shows the app was created. */
export function markWindowCreated(): void {
  windowCreatedAt = performance.now()
}

/** How long the bundle had been running when its window was created. A service start makes this long. */
export function millisecondsBeforeWindow(): number {
  return Math.round(windowCreatedAt - bundleRanAt)
}
