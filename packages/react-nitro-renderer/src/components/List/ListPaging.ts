/** Makes each horizontal list item a viewport-wide page. */
export interface ListPaging {
  /** Initial page and the destination of subsequent programmatic page changes. */
  index: number
  /** Called after a page settles, including native touch and accessibility scrolling. */
  onPageSelected: (index: number) => void
}
