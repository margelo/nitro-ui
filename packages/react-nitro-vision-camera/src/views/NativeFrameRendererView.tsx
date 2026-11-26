import {
  registerView,
  type ViewProps,
  viewPropsSetters,
} from 'react-nitro-renderer'
import {
  FrameRendererView,
  type FrameRendererViewMethods,
  type FrameRendererViewProps,
} from '../specs/views/FrameRendererView.nitro'

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    FrameRendererView: {
      view: FrameRendererView
      props: FrameRendererViewProps & ViewProps<number>
    }
  }
}

/**
 * The `<NativeFrameRendererView />` component.
 *
 * @see {@linkcode FrameRendererView}
 * @see {@linkcode FrameRendererViewProps}
 * @see {@linkcode FrameRendererViewMethods}
 */
export const NativeFrameRendererView = registerView(
  'FrameRendererView',
  () => new FrameRendererView(),
  {
    ...viewPropsSetters,
    renderer: (view, renderer) => {
      view.renderer = renderer
    },
  },
)
