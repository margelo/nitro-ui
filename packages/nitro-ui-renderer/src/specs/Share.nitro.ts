import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Share'

export interface ShareContent {
  /** Text to share. */
  message?: string
  /** A link to share. */
  url?: string
  /** A subject line for apps that use one, such as email. */
  subject?: string
}

export interface ShareResult {
  /**
   * Whether the content was shared.
   * On iOS, `true` once the chosen app or action finishes sharing.
   * On Android, `true` when the person picks an app. Actions built into the share sheet, such as Copy, report `false`.
   */
  completed: boolean
  /**
   * Where the content was shared: the activity type on iOS, such as `com.apple.UIKit.activity.Mail`,
   * or the package name of the chosen app on Android. `undefined` when the share sheet doesn't say.
   */
  activityType?: string
}

@Android({ language: 'kotlin', implementation: { className: 'HybridShare' } })
@iOS({ language: 'swift', implementation: { className: 'HybridShare' } })
export declare class Share extends HybridObject {
  /**
   * Shows the system share sheet, which lists other apps that can receive the content.
   * Resolves when the share sheet closes. Rejects while another share sheet is showing.
   */
  static share(content: ShareContent): Promise<ShareResult>
}
