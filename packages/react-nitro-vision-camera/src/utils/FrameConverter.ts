import type { Image } from 'react-nitro-renderer/hybrids'
import type { Depth } from '../specs/instances/Depth.nitro'
import type { Frame } from '../specs/instances/Frame.nitro'
import { FrameConverter } from '../specs/utils/FrameConverter.nitro'

/**
 * The {@linkcode HybridFrameConverter} can be used to convert
 * {@linkcode Frame}s and {@linkcode Depth} frames to
 * {@linkcode Image}s.
 */
export const HybridFrameConverter = new FrameConverter()
