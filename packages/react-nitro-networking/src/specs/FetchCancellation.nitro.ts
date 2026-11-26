import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/FetchCancellation'

/** Cancels native requests sharing the same AbortSignal, including their response bodies. */
@Android({ language: 'kotlin', implementation: { className: 'HybridFetchCancellation' } })
@iOS({ language: 'swift', implementation: { className: 'HybridFetchCancellation' } })
export declare class FetchCancellation extends HybridObject {
  public constructor()
  readonly cancelled: boolean
  cancel(): void
}
