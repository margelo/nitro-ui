import { useCallback, useEffect, useRef, useState } from 'react'
import { MarkdownProcessor } from './specs/MarkdownProcessor.nitro'

type ProcessedMarkdown = {
  status: 'ready'
  source: string
  streaming: boolean
  blocks: string[]
} | {
  status: 'error'
  error: unknown
}

interface Snapshot {
  source: string
  streaming: boolean
}

interface ProcessingSession {
  latest: Snapshot
  pending: Snapshot | undefined
  inFlight: boolean
}

export function useProcessedMarkdown(markdown: string, streaming: boolean) {
  const [processor] = useState(() => new MarkdownProcessor())
  const [result, setResult] = useState<ProcessedMarkdown>({
    status: 'ready',
    source: '',
    streaming: false,
    blocks: [],
  })
  const session = useRef<ProcessingSession | undefined>(undefined)

  const processLatest = useCallback(function processLatest(current: ProcessingSession): void {
    const snapshot = current.pending
    if (current.inFlight || snapshot === undefined) {
      return
    }
    current.pending = undefined
    current.inFlight = true
    const work = processor.process(snapshot.source, snapshot.streaming)
    const completion = work.then((processed) => {
      if (session.current === current && processed !== undefined) {
        setResult({
          status: 'ready',
          source: snapshot.source,
          streaming: snapshot.streaming,
          blocks: processed,
        })
      }
    }, (error: unknown) => {
      if (session.current === current) {
        setResult({ status: 'error', error: error })
      }
    })
    completion.finally(() => {
      current.inFlight = false
      if (session.current === current) {
        processLatest(current)
      }
    })
  }, [processor])

  useEffect(() => {
    const snapshot: Snapshot = { source: markdown, streaming: streaming }
    let current = session.current
    let append = false
    if (current !== undefined && streaming && current.latest.streaming) {
      append = markdown.startsWith(current.latest.source)
    }
    if (current === undefined || append === false) {
      processor.cancel()
      current = { latest: snapshot, pending: snapshot, inFlight: false }
      session.current = current
    } else {
      current.latest = snapshot
      current.pending = snapshot
    }
    processLatest(current)
  }, [markdown, streaming, processor, processLatest])

  useEffect(() => {
    return () => {
      session.current = undefined
      processor.cancel()
    }
  }, [processor])

  if (result.status === 'error') {
    throw result.error
  }
  return result
}
