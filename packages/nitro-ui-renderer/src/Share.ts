import { Share as NativeShare, type ShareContent, type ShareResult } from './specs/Share.nitro'

export type { ShareContent, ShareResult }

export const Share = {
  /**
   * Shows the system share sheet for a message, a link, or both, so the person can send them to another app.
   * Resolves when the share sheet closes. Rejects while another share sheet is showing.
   */
  async share(content: ShareContent): Promise<ShareResult> {
    if (content.message === undefined && content.url === undefined) {
      throw new TypeError('Share a message, a url, or both.')
    }
    return await NativeShare.share(content)
  },
}
