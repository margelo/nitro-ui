import { useLayoutEffect, useRef } from 'react'
import type { ScrollEvent } from '../specs/ScrollEvent'
import type { ScrollView } from '../specs/ScrollView.nitro'

export function useOnScroll<T extends Pick<ScrollView, 'setOnScroll'>>(onScroll?: (event: ScrollEvent) => void) {
  const ref = useRef<T | null>(null)
  useLayoutEffect(() => {
    const view = ref.current
    if (view === null || onScroll === undefined) return
    view.setOnScroll(onScroll)
    return () => view.setOnScroll(undefined)
  }, [onScroll])
  return ref
}
