import { useCallback, useRef, type ReactNode } from 'react'
import { useCurrentTime, usePlayerState, type MediaPlayer } from 'react-nitro-media'
import { TapGestureRecognizer, View } from 'react-nitro-renderer'
import { Text } from '../Text'

export function formatTime(seconds: number): string {
  const whole = Math.floor(seconds)
  const minutes = Math.floor(whole / 60)
  const rest = `${whole % 60}`.padStart(2, '0')
  return `${minutes}:${rest}`
}

// Time changes several times a second, so only this component re-renders for it.
export function Progress({ player }: { player: MediaPlayer }) {
  const currentTime = useCurrentTime(player)
  const duration = usePlayerState(player, (state) => state.duration)
  const text = duration > 0 ? `${formatTime(currentTime)} / ${formatTime(duration)}` : formatTime(currentTime)
  return <Text fontSize={15} layout={{ marginTop: 4 }}>{text}</Text>
}

export function Row({ children }: { children: ReactNode }) {
  return <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 }}>{children}</View>
}

export function Button({ text, selected, onTap }: { text: string; selected?: boolean; onTap: () => void }) {
  // A stable factory keeps the attached recognizer across re-renders, so a tap in progress is not dropped.
  const onTapRef = useRef(onTap)
  onTapRef.current = onTap
  const gestureRecognizers = useCallback(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => onTapRef.current()
    return [gesture]
  }, [])
  return (
    <Text
      fontSize={15}
      {...(selected === true ? { color: 'white' } : {})}
      layout={{ paddingTop: 8, paddingBottom: 8, paddingLeft: 12, paddingRight: 12, marginRight: 8, marginTop: 8 }}
      style={{ background: selected === true ? '#0a84ff' : '#8884', cornerRadius: 8 }}
      gestureRecognizers={gestureRecognizers}
    >
      {text}
    </Text>
  )
}
