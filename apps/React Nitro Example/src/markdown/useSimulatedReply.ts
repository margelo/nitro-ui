import { useCallback, useEffect, useMemo, useState } from 'react'

type Status = 'idle' | 'streaming' | 'paused' | 'complete'

interface Progress {
  status: Status
  count: number
}

export function useSimulatedReply(reply: string) {
  const characters = useMemo(() => {
    return Array.from(reply)
  }, [reply])
  const [progress, setProgress] = useState<Progress>({ status: 'idle', count: 0 })

  useEffect(() => {
    if (progress.status === 'streaming') {
      const interval = setInterval(() => {
        setProgress((current) => {
          if (current.status !== 'streaming') {
            return current
          }
          const nextCount = current.count + 4
          const count = Math.min(nextCount, characters.length)
          const status = count === characters.length ? 'complete' : 'streaming'
          return { status: status, count: count }
        })
      }, 32)
      return () => clearInterval(interval)
    }
    return undefined
  }, [characters, progress.status])

  const start = useCallback(() => {
    setProgress({ status: 'streaming', count: 0 })
  }, [])

  const pause = useCallback(() => {
    setProgress((current) => {
      if (current.status === 'streaming') {
        return { status: 'paused', count: current.count }
      }
      return current
    })
  }, [])

  const showComplete = useCallback(() => {
    setProgress({ status: 'complete', count: characters.length })
  }, [characters])

  const markdown = useMemo(() => {
    const visibleCharacters = characters.slice(0, progress.count)
    return visibleCharacters.join('')
  }, [characters, progress.count])

  return {
    markdown: markdown,
    status: progress.status,
    count: progress.count,
    total: characters.length,
    start: start,
    pause: pause,
    showComplete: showComplete,
  }
}
