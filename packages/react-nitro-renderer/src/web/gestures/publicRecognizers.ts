import type { LongPressGestureRecognizer as LongPressSpec } from '../../specs/Gestures/LongPressGestureRecognizer.nitro'
import type { PanGestureRecognizer as PanSpec } from '../../specs/Gestures/PanGestureRecognizer.nitro'
import type { TapGestureRecognizer as TapSpec } from '../../specs/Gestures/TapGestureRecognizer.nitro'
import {
  LongPressGestureRecognizer as WebLongPress,
  PanGestureRecognizer as WebPan,
  TapGestureRecognizer as WebTap,
} from './recognizers'

export const TapGestureRecognizer: typeof TapSpec = WebTap
export type TapGestureRecognizer = TapSpec
export const LongPressGestureRecognizer: typeof LongPressSpec = WebLongPress
export type LongPressGestureRecognizer = LongPressSpec
export const PanGestureRecognizer: typeof PanSpec = WebPan
export type PanGestureRecognizer = PanSpec
