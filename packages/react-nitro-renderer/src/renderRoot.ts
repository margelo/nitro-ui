import { createNitroRenderer } from "./NitroRendererHostConfig";
import type { ViewController } from "./specs/ViewController.nitro";
import type { ReactRoot } from "./types/ReactRoot";
import { createElement } from "react";
import { RootContext } from "./contexts/RootContext";
import { RootLayoutContext } from "./contexts/RootLayoutContext";
import { RendererContext } from "./contexts/RendererContext";

export function renderRoot(
  reactElement: React.ReactElement,
  rootViewController: ViewController,
) {
  const reactRootView: ReactRoot = {
    rootView: rootViewController.view,
  };
  const renderer = createNitroRenderer(reactRootView.rootView);
  const ReactNitroRenderer = renderer.reconciler;
  rootViewController.addOnSizeChangedListener(renderer.requestLayout);
  const reactContainer = ReactNitroRenderer.createContainer(
    reactRootView,
    1, // tag
    null, //hydrationCallbacks
    false, //isStrictMode
    false, // concurrentUpdatesByDefaultOverride
    "surface-", // identifierPrefix,
    function onUncaughtError(error, info) {
      console.error("React Nitro Renderer Error:", error, info);
    },
    function onCaughtError(error, info) {
      console.error("React Nitro Renderer Caught Error:", error, info);
    },
    function onRecoverableError(error, info) {
      console.error("React Nitro Renderer Recoverable Error:", error, info);
    },
    function onDefaultTransitionIndicator() {
      console.warn(
        "onDefaultTransitionIndicator() called, no idea what it does",
      );
    },
    null, // transitionCallbacks
  );

  const layoutElement = createElement(
    RootLayoutContext.Provider,
    { value: renderer.requestLayout },
    reactElement,
  );
  const contextElement = createElement(
    RootContext.Provider,
    { value: rootViewController },
    layoutElement,
  );
  const rootElement = createElement(
    RendererContext.Provider,
    { value: renderer },
    contextElement,
  );
  ReactNitroRenderer.updateContainer(rootElement, reactContainer);
}
