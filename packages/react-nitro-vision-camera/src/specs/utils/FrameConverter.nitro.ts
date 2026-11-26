import type { Image } from 'react-nitro-renderer/hybrids'
import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Depth } from '../instances/Depth.nitro'
import type { Frame } from '../instances/Frame.nitro'

export * from '#nitro/FrameConverter'

/**
 * The {@linkcode FrameConverter} can convert {@linkcode Frame}s
 * and {@linkcode Depth} to {@linkcode Image}s.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridFrameConverter' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridFrameConverter' } })
export declare class FrameConverter extends HybridObject {
  public constructor()
  // Frame -> Image converter
  /**
   * Converts the given {@linkcode Frame} to an {@linkcode Image}.
   * This performs a CPU copy.
   *
   * @throws If the Frame is invalid ({@linkcode Frame.isValid}).
   */
  convertFrameToImage(frame: Frame): Image
  /**
   * Asynchronously converts this {@linkcode Frame} to an
   * {@linkcode Image}.
   * This performs a CPU copy.
   *
   * @throws If the Frame is invalid ({@linkcode Frame.isValid}).
   */
  convertFrameToImageAsync(frame: Frame): Promise<Image>

  /**
   * Converts the {@linkcode Depth} frame to an {@linkcode Image}.
   *
   * The resulting {@linkcode Image} will be a grey-scale RGB image,
   * where black pixels are far away, and white pixels are close by.
   */
  convertDepthToImage(depth: Depth): Image
  convertDepthToImageAsync(depth: Depth): Promise<Image>
}
