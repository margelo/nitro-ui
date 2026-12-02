import { useLayoutEffect, useMemo } from 'react'
import { TapGestureRecognizer } from '../specs/Gestures/TapGestureRecognizer.nitro'

/** Keeps the same recognizer across callback changes. Omit the callback to detach it. */
export function useTapGesture(onTap?: TapGestureRecognizer['onTap']) {
  const enabled = onTap !== undefined
  const gestures = useMemo((): [TapGestureRecognizer] | undefined => {
    if (enabled === false) return undefined
    const tap = new TapGestureRecognizer()
    return [tap]
  }, [enabled])

  useLayoutEffect(() => {
    if (gestures === undefined) return
    const [tap] = gestures
    tap.onTap = onTap
    return () => { tap.onTap = undefined }
  }, [gestures, onTap])

  return gestures
}
