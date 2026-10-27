import { createNitroRenderer } from "./NitroRendererHostConfig";
import type { ViewController } from "./specs/ViewController.nitro";
import type { ReactRoot } from "./types/ReactRoot";
import { createElement } from "react";
import { RootProvider } from "./contexts/RootProvider";

export function renderRoot(
  reactElement: React.ReactElement,
  rootViewController: ViewController,
) {
  const reactRootView: ReactRoot = {
    rootView: rootViewController.view,
  };
  const ReactNitroRenderer = createNitroRenderer(reactRootView.rootView);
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
  );

  const rootElement = createElement(
    RootProvider,
    { viewController: rootViewController },
    reactElement,
  );
  ReactNitroRenderer.updateContainer(rootElement, reactContainer);
}
