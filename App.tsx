import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimationCurve, TapGestureRecognizer, View, type ViewRef } from 'nitro-ui-renderer'
import { Text } from './Text'

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(() => resolve(), milliseconds))
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const box = useRef<ViewRef>(null)
  const running = useRef(false)
  const [verdict, setVerdict] = useState('Repeat probe ready')
  const [details, setDetails] = useState('Tap Run repeat')

  const tap = useMemo(() => {
    const run = async () => {
      const view = box.current
      if (view === null || running.current) return
      running.current = true
      setVerdict('Running')
      setDetails('...')
      try {
        view.setTranslation(0, 0, 0)
        await wait(100)
        const origin = view.getFrameInWindow().x
        const completions: boolean[] = []
        const animator = view.animate(1, AnimationCurve.Linear, () => {
          view.setTranslation(200, 0, 0)
        }, { repeatCount: 3, autoreverses: true })
        animator.addCompletion((finished) => { completions.push(finished) })
        const start = Date.now()
        animator.startAnimation()
        const samples: number[] = []
        for (const t of [750, 1750, 2750]) {
          await wait(Math.max(0, start + t - Date.now()))
          samples.push(Math.round(view.getFrameInWindow().x - origin))
        }
        while (completions.length === 0 && Date.now() - start < 7000) await wait(20)
        const elapsed = Date.now() - start
        await wait(400)
        const end = Math.round(view.getFrameInWindow().x - origin)
        const tx = view.translation.x
        const [a = -1, b = -1, c = -1] = samples
        const ok = a > 100 && b >= 0 && b < 100 && c > 100
          && completions.length === 1 && completions[0] === true
          && elapsed >= 2800 && Math.abs(end - 200) <= 2 && Math.abs(tx - 200) < 0.5
        setVerdict(ok ? 'REPEAT OK' : 'REPEAT WRONG')
        setDetails(`samples=${samples.join(',')} end=${end} tx=${tx} completions=[${completions.join(',')}] elapsed=${elapsed}`)
      } catch (error) {
        setVerdict('REPEAT WRONG')
        setDetails(`threw: ${String(error)}`)
      } finally {
        running.current = false
      }
    }
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => { void run() }
    return [gesture]
  }, [])

  return (
    <View layout={{ flex: 1, paddingTop: 100, paddingHorizontal: 20, gap: 16 }}>
      <View layout={{ width: 320, height: 60 }} style={{ background: '#dddddd' }}>
        <View ref={box} layout={{ width: 60, height: 60 }} style={{ background: '#e5484d' }} />
      </View>
      <Text
        layout={{ paddingHorizontal: 12, paddingVertical: 10, alignSelf: 'flex-start' }}
        style={{ background: 'rgba(0, 122, 255, 0.35)', cornerRadius: 8 }}
        gestureRecognizers={tap}
      >
        Run repeat
      </Text>
      <Text fontSize={20}>{verdict}</Text>
      <Text fontSize={13}>{details}</Text>
    </View>
  )
}
