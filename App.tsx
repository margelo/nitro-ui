import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimationCurve, TapGestureRecognizer, View, type Animator, type ViewRef } from 'nitro-ui-renderer'
import { Text } from './Text'

function Button({ label, onTap }: { label: string; onTap: () => void }) {
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = onTap
    return [tap]
  }, [onTap])
  return (
    <Text
      color="black"
      layout={{ paddingHorizontal: 16, paddingVertical: 10 }}
      style={{ background: 'rgba(120, 120, 128, 0.25)', cornerRadius: 8 }}
      gestureRecognizers={gestures}
    >
      {label}
    </Text>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useEffect(() => { onReady() }, [onReady])
  const box = useRef<ViewRef>(null)
  const animator = useRef<Animator | null>(null)
  const origin = useRef(0)
  const completions = useRef<boolean[]>([])
  const [samplingDone, setSamplingDone] = useState(false)
  const [sampling, setSampling] = useState('Not started')
  const [halted, setHalted] = useState(false)
  const [haltInfo, setHaltInfo] = useState('Not halted')

  const start = useCallback(() => {
    const view = box.current
    if (view === null || animator.current !== null) return
    origin.current = view.getFrameInWindow().x
    const pulse = view.animate(1.0, AnimationCurve.Linear, () => {
      view.setTranslation(220, 0, 0)
    }, { repeatCount: Infinity, autoreverses: true })
    pulse.addCompletion((finished) => { completions.current.push(finished) })
    animator.current = pulse
    pulse.startAnimation()
    setSampling('Sampling in progress')
    const samples: number[] = []
    const startedAt = Date.now()
    const tick = () => {
      const current = box.current
      if (current === null) return
      samples.push(current.getFrameInWindow().x - origin.current)
      if (Date.now() - startedAt < 3500) {
        requestAnimationFrame(tick)
        return
      }
      let maxStep = 0
      let reversals = 0
      let direction = 0
      for (let i = 1; i < samples.length; i++) {
        const delta = (samples[i] ?? 0) - (samples[i - 1] ?? 0)
        maxStep = Math.max(maxStep, Math.abs(delta))
        const sign = Math.abs(delta) < 0.5 ? 0 : Math.sign(delta)
        if (sign !== 0 && direction !== 0 && sign !== direction) reversals++
        if (sign !== 0) direction = sign
      }
      const min = Math.min(...samples)
      const max = Math.max(...samples)
      setSampling(`n ${samples.length}, max step ${maxStep.toFixed(1)}, min ${min.toFixed(0)}, max ${max.toFixed(0)}, reversals ${reversals}, completions ${completions.current.length}`)
      setSamplingDone(true)
    }
    requestAnimationFrame(tick)
  }, [])

  const halt = useCallback(() => {
    const view = box.current
    const pulse = animator.current
    if (view === null || pulse === null) return
    pulse.stopAnimation(true)
    const offset = view.getFrameInWindow().x - origin.current
    setTimeout(() => {
      const later = view.getFrameInWindow().x - origin.current
      setHaltInfo(`completions [${completions.current.join(',')}], x at stop ${offset.toFixed(0)}, x later ${later.toFixed(0)}, translation ${view.translation.x.toFixed(0)}`)
      setHalted(true)
    }, 300)
  }, [])

  return (
    <View layout={{ flex: 1, paddingTop: 80, paddingHorizontal: 20, gap: 16 }} style={{ background: 0xffffffff }}>
      <Text color="black">Repeat test ready</Text>
      <View layout={{ width: 320, height: 100, justifyContent: 'center' }} style={{ background: 0xddddddff }}>
        <View ref={box} layout={{ width: 100, height: 100 }} style={{ background: 0xe5484dff }} />
      </View>
      <View layout={{ flexDirection: 'row', gap: 12 }}>
        <Button label="Start" onTap={start} />
        <Button label="Halt" onTap={halt} />
      </View>
      {samplingDone ? <Text color="black">Sampling done</Text> : null}
      <Text color="black" fontSize={13}>{sampling}</Text>
      {halted ? <Text color="black">Halted</Text> : null}
      <Text color="black" fontSize={13}>{haltInfo}</Text>
    </View>
  )
}
