import { iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/ControlProvider'

/** What a control shows right now. Fields left out keep the values the control declared. */
export interface ControlState {
  /** A toggle's value. */
  isOn?: boolean
  title?: string
  /** An SF Symbol name. */
  icon?: string
  /** A color, such as `#FF9500`. */
  tint?: string
  /** A toggle's status text, such as "25 min left". Defaults to On and Off. */
  status?: string
}

/**
 * Serves one Control Center control kind. The widget extension's JavaScript creates one per control,
 * and native code calls back into it for the control's state and when the user taps it.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridControlProvider' } })
export declare class ControlProvider extends HybridObject {
  /**
   * @param kind Matches the kind declared to iOS at build time.
   * @param state Reads what the control shows, when Control Center or the Lock Screen draws it.
   * @param perform Runs when the user taps the control, with a toggle's new value.
   */
  public constructor(
    kind: string,
    state: (configuration: Record<string, string>) => Promise<ControlState>,
    perform: (value: boolean | undefined, configuration: Record<string, string>) => Promise<void>,
  )

  readonly kind: string
}
