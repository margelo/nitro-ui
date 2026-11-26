import {
  registerView,
  type ViewProps,
  viewPropsSetters,
} from 'react-nitro-renderer'
import type { CameraPreviewOutput } from '../specs/outputs/CameraPreviewOutput.nitro'
import type { CameraSession } from '../specs/session/CameraSession.nitro'
import {
  PreviewView,
  type PreviewViewMethods,
  type PreviewViewProps,
} from '../specs/views/PreviewView.nitro'
import type { Camera } from './Camera'

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    PreviewView: { view: PreviewView; props: PreviewViewProps & ViewProps<number> }
  }
}

/**
 * The `<NativePreviewView />` component.
 *
 * The higher-level {@linkcode Camera} component
 * renders this native component under the hood.
 *
 * The `<NativePreviewView />` requires a {@linkcode CameraPreviewOutput}
 * that is also connected to a {@linkcode CameraSession} to
 * display a live Camera feed.
 *
 * @see {@linkcode PreviewView}
 * @see {@linkcode PreviewViewProps}
 * @see {@linkcode PreviewViewMethods}
 * @example
 * ```tsx
 * function App() {
 *   const previewView = useRef<PreviewView>(null)
 *   const previewOutput = usePreviewOutput()
 *
 *   return (
 *     <NativePreviewView
 *       layout={{ flex: 1 }}
 *       previewOutput={previewOutput}
 *       ref={previewView}
 *     />
 *   )
 * }
 * ```
 */
export const NativePreviewView = registerView(
  'PreviewView',
  () => new PreviewView(),
  {
    ...viewPropsSetters,
    previewOutput: (view, previewOutput) => {
      view.previewOutput = previewOutput
    },
    resizeMode: (view, resizeMode) => {
      view.resizeMode = resizeMode
    },
    implementationMode: (view, implementationMode) => {
      view.implementationMode = implementationMode
    },
    gestureControllers: (view, gestureControllers) => {
      view.gestureControllers = gestureControllers
    },
    onPreviewStarted: (view, onPreviewStarted) => {
      view.onPreviewStarted = onPreviewStarted
    },
    onPreviewStopped: (view, onPreviewStopped) => {
      view.onPreviewStopped = onPreviewStopped
    },
  },
)
