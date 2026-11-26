import type { RuntimeThreadProvider } from '../threading/RuntimeThreadProvider'

// TODO: Load the provider from a worklets package once React Nitro supports worklet runtimes.
function getProvider(): RuntimeThreadProvider {
  throw new Error(
    'Cannot use Frame Processors or SharedValues - worklet runtimes are not yet supported in React Nitro!',
  )
}

/**
 * The {@linkcode RuntimeThreadProvider} for Frame Processors.
 *
 * Worklet runtimes are not yet supported in React Nitro, so accessing anything
 * on {@linkcode VisionCameraWorkletsProxy} will throw.
 */
export const VisionCameraWorkletsProxy: RuntimeThreadProvider = {
  createAsyncRunner: () => getProvider().createAsyncRunner(),
  createRuntimeForThread: (thread) =>
    getProvider().createRuntimeForThread(thread),
  bindUIUpdatesToController: (value, controller, funcName) =>
    getProvider().bindUIUpdatesToController(value, controller, funcName),
}
