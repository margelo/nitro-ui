import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  useCurrentTime,
  useMediaPlayerPool,
  useMediaPreloader,
  usePlayerState,
  VideoView,
  type MediaPlayer,
  type MediaSource,
} from 'react-nitro-media'
import {
  AnimationCurve,
  GestureRecognizerState,
  PanGestureRecognizer,
  TapGestureRecognizer,
  View,
  type ViewRef,
  type ViewSpec,
} from 'react-nitro-renderer'
import { Text } from '../Text'

type Reel = {
  id: string
  author: string
  caption: string
  source: MediaSource
}

function clip(name: string, file: string): MediaSource {
  return { uri: `https://test-videos.co.uk/vids/${name}/mp4/h264/720/${file}`, useCaching: true }
}

const reels: Reel[] = [
  { id: 'bunny', author: '@blender', caption: 'Big Buck Bunny', source: clip('bigbuckbunny', 'Big_Buck_Bunny_720_10s_5MB.mp4') },
  { id: 'jellyfish', author: '@ocean', caption: 'Jellyfish drifting', source: clip('jellyfish', 'Jellyfish_720_10s_5MB.mp4') },
  { id: 'sintel', author: '@blender', caption: 'Sintel', source: clip('sintel', 'Sintel_720_10s_5MB.mp4') },
  {
    id: 'bipbop',
    author: '@apple',
    caption: 'An HLS stream',
    source: { uri: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8' },
  },
  { id: 'bunny-short', author: '@blender', caption: 'Bunny, the short cut', source: clip('bigbuckbunny', 'Big_Buck_Bunny_720_10s_1MB.mp4') },
  { id: 'jellyfish-short', author: '@ocean', caption: 'More jellyfish', source: clip('jellyfish', 'Jellyfish_720_10s_1MB.mp4') },
  { id: 'sintel-short', author: '@blender', caption: 'Sintel again', source: clip('sintel', 'Sintel_720_10s_1MB.mp4') },
  {
    id: 'mux',
    author: '@mux',
    caption: 'A test stream from Mux',
    source: { uri: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
  },
]

/** Three slots show the previous, current and next reel. Each reel always lands in slot `index % 3`. */
const SLOT_COUNT = 3
const DOUBLE_TAP_MS = 250
const PRELOAD_AHEAD = 3
// Stable style objects, so re-renders do not reset opacity that gestures change.
const visible = { opacity: 1 }
const hidden = { opacity: 0 }

/**
 * An Instagram Reels style feed: swipe up and down through full screen videos.
 *
 * The pager is three stacked slots moved with a pan gesture. Once vertical paging and
 * active item signals land in `List`, this can become a `List` with one player per visible row.
 */
export function ReelsScreen() {
  const [index, setIndex] = useState(0)
  const indexRef = useRef(index)
  indexRef.current = index
  const pool = useMediaPlayerPool(SLOT_COUNT, { loop: true, timeUpdateInterval: 0.1 })
  const preloader = useMediaPreloader()

  // The current, next and previous reels each keep a player. Acquiring the current one last makes it the newest.
  const players = useMemo(() => {
    const assigned = new Map<number, MediaPlayer>()
    for (const offset of [-1, 1, 0]) {
      const reel = reels[index + offset]
      if (reel !== undefined) assigned.set(index + offset, pool.acquire(reel.id, reel.source))
    }
    return assigned
  }, [index, pool])

  useEffect(() => {
    const current = players.get(index)
    if (current === undefined) return
    pool.pauseOthers(current)
    current.play()
  }, [index, players, pool])

  // Warms up the reels after the next one, and drops preloads that fell behind.
  useEffect(() => {
    reels.forEach((reel, reelIndex) => {
      const ahead = reelIndex - index
      if (ahead >= 2 && ahead <= PRELOAD_AHEAD + 1) preloader.preload(reel.source, 4)
      else if (ahead < 0 || ahead > PRELOAD_AHEAD + 1) preloader.cancel(reel.source)
    })
  }, [index, preloader])

  const container = useRef<ViewRef>(null)
  const slots = useRef<(ViewRef | null)[]>([])
  const heart = useRef<ViewRef>(null)
  const height = useRef(0)
  // The reel each slot showed when its translation was last set, so a swipe only snaps recycled slots.
  const placed = useRef<(number | undefined)[]>([])

  const place = useCallback((current: number, offset: number) => {
    for (const [slot, view] of slots.current.entries()) {
      if (view == null) continue
      const reelIndex = reelIndexForSlot(slot, current)
      view.setTranslation(0, (reelIndex - current) * height.current + offset, 0)
      placed.current[slot] = reelIndex
    }
  }, [])

  // A swipe already animated the slots that stay on screen. Only the recycled slot jumps to its new place.
  useEffect(() => {
    for (const [slot, view] of slots.current.entries()) {
      const reelIndex = reelIndexForSlot(slot, index)
      if (view == null || placed.current[slot] === reelIndex) continue
      view.setTranslation(0, (reelIndex - index) * height.current, 0)
      placed.current[slot] = reelIndex
    }
  }, [index])

  const showHeart = useCallback(() => {
    const view = heart.current
    if (view == null) return
    view.opacity = 1
    view.setScale(0.4, 0.4, 1)
    view.animateSpring(0.35, 0.5, () => view.setScale(1.2, 1.2, 1)).startAnimation()
    view.animate(0.3, AnimationCurve.Linear, () => {
      view.opacity = 0
    }).startAnimation(0.5)
  }, [])

  const gestures = useCallback((view: ViewSpec) => {
    const pan = new PanGestureRecognizer()
    pan.maximumNumberOfTouches = 1
    pan.onPan = (gesture) => {
      if (gesture.state === GestureRecognizerState.Began) {
        height.current = view.getFrame().height
        return
      }
      const current = indexRef.current
      const dy = gesture.translation(view).y
      if (gesture.state === GestureRecognizerState.Changed) {
        // Resists dragging past the first and last reel.
        const atEdge = (dy > 0 && current === 0) || (dy < 0 && current === reels.length - 1)
        place(current, atEdge ? dy / 3 : dy)
        return
      }
      const target = swipeTarget(current, dy, gesture.velocity(view).y, height.current)
      const slotsToMove = slots.current
      const animator = view.animateSpring(0.35, 1, () => {
        for (const [slot, slotView] of slotsToMove.entries()) {
          slotView?.setTranslation(0, (reelIndexForSlot(slot, current) - target) * height.current, 0)
        }
      })
      animator.startAnimation()
      setIndex(target)
    }

    // A second tap within DOUBLE_TAP_MS likes the reel instead of toggling playback.
    let pendingTap: ReturnType<typeof setTimeout> | undefined
    const tap = new TapGestureRecognizer()
    tap.onTap = () => {
      if (pendingTap !== undefined) {
        clearTimeout(pendingTap)
        pendingTap = undefined
        showHeart()
        return
      }
      pendingTap = setTimeout(() => {
        pendingTap = undefined
        const player = pool.peek(reels[indexRef.current]?.id ?? '')
        if (player === undefined) return
        if (player.state.isPlaying) player.pause()
        else player.play()
      }, DOUBLE_TAP_MS)
    }
    return [pan, tap]
  }, [place, pool, showHeart])

  // Places the slots once the container has a size. Until then only the current reel shows.
  const [isPlaced, setIsPlaced] = useState(false)
  useEffect(() => {
    let attempts = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const measure = () => {
      const frameHeight = container.current?.getFrame().height ?? 0
      if (frameHeight > 0) {
        height.current = frameHeight
        place(indexRef.current, 0)
        setIsPlaced(true)
        return
      }
      attempts += 1
      if (attempts < 60) timer = setTimeout(measure, 16)
    }
    measure()
    return () => {
      if (timer !== undefined) clearTimeout(timer)
    }
  }, [place])

  return (
    <View
      ref={container}
      layout={{ flex: 1, overflow: 'hidden' }}
      style={{ background: 'black' }}
      gestureRecognizers={gestures}
    >
      {Array.from({ length: SLOT_COUNT }, (_, slot) => {
        const reelIndex = reelIndexForSlot(slot, index)
        const reel = reels[reelIndex]
        return (
          <View
            key={slot}
            ref={(view) => {
              slots.current[slot] = view
            }}
            layout={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            style={isPlaced || reelIndex === index ? visible : hidden}
          >
            {reel !== undefined && (
              <ReelSlide reel={reel} player={players.get(reelIndex)} isCurrent={reelIndex === index} />
            )}
          </View>
        )
      })}
      <View
        layout={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' }}
        isUserInteractionEnabled={false}
      >
        <View ref={heart} style={hidden}>
          <Text fontSize={96} color="white">♥</Text>
        </View>
      </View>
    </View>
  )
}

function slotOf(index: number): number {
  return ((index % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT
}

/** The reel shown in `slot` while `current` is on screen: one of `current - 1`, `current` or `current + 1`. */
function reelIndexForSlot(slot: number, current: number): number {
  const delta = (slot - slotOf(current) + SLOT_COUNT) % SLOT_COUNT
  return current + (delta === 2 ? -1 : delta)
}

/** The reel a swipe that ended with `dy` and `velocity` lands on. */
function swipeTarget(current: number, dy: number, velocity: number, height: number): number {
  if ((dy < -height * 0.2 || velocity < -600) && current < reels.length - 1) return current + 1
  if ((dy > height * 0.2 || velocity > 600) && current > 0) return current - 1
  return current
}

function ReelSlide({ reel, player, isCurrent }: { reel: Reel; player: MediaPlayer | undefined; isCurrent: boolean }) {
  return (
    <View layout={{ flex: 1 }}>
      <VideoView player={player} contentFit="cover" layout={{ flex: 1 }} />
      <View layout={{ position: 'absolute', left: 16, right: 16, bottom: 120 }}>
        <Text fontSize={17} color="white">{reel.author}</Text>
        <Text fontSize={15} color="white" layout={{ marginTop: 4 }}>{reel.caption}</Text>
        {isCurrent && player !== undefined && <ProgressBar player={player} />}
      </View>
    </View>
  )
}

// Only this bar re-renders for time updates.
function ProgressBar({ player }: { player: MediaPlayer }) {
  const currentTime = useCurrentTime(player)
  const duration = usePlayerState(player, (state) => state.duration)
  const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0
  return (
    <View layout={{ height: 3, marginTop: 12 }} style={{ background: '#ffffff40', cornerRadius: 1.5 }}>
      <View layout={{ height: 3, width: `${progress * 100}%` }} style={{ background: 'white', cornerRadius: 1.5 }} />
    </View>
  )
}
