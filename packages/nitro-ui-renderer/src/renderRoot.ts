import { createNitroRenderer } from "./NitroRendererHostConfig";
import type { ViewController } from "./specs/ViewController.nitro";
import type { Window } from "./specs/Window.nitro";
import type { ReactRoot } from "./types/ReactRoot";
import { createElement } from "react";
import { RootProviders } from "./RootProviders";

/**
 * Mounts {@linkcode reactElement} into {@linkcode rootViewController}.
 * Pass {@linkcode window} so hooks such as {@linkcode useWindowSize} and {@linkcode useBreakpoint}
 * can observe the hosting window's dimensions.
 */
export function renderRoot(
  reactElement: React.ReactElement,
  rootViewController: ViewController,
  window?: Window,
) {
  const reactRootView: ReactRoot = {
    rootView: rootViewController.view,
  };
  const renderer = createNitroRenderer(reactRootView.rootView);
  const NitroUIRenderer = renderer.reconciler;
  rootViewController.addOnSizeChangedListener(renderer.requestLayout);
  const reactContainer = NitroUIRenderer.createContainer(
    reactRootView,
    1, // tag
    null, //hydrationCallbacks
    false, //isStrictMode
    false, // concurrentUpdatesByDefaultOverride
    "surface-", // identifierPrefix,
    function onUncaughtError(error, info) {
      console.error("NitroUI Renderer Error:", error, info);
    },
    function onCaughtError(error, info) {
      console.error("NitroUI Renderer Caught Error:", error, info);
    },
    function onRecoverableError(error, info) {
      console.error("NitroUI Renderer Recoverable Error:", error, info);
    },
    function onDefaultTransitionIndicator() {
      console.warn(
        "onDefaultTransitionIndicator() called, no idea what it does",
      );
    },
    null, // transitionCallbacks
  );

  const rootElement = createElement(RootProviders, {
    renderer: renderer,
    viewController: rootViewController,
    window: window,
    children: reactElement,
  });
  NitroUIRenderer.updateContainer(rootElement, reactContainer);
}
