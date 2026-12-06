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
      // As in React Native, the global handler gets the component stack on the error.
      try {
        if (error instanceof Error && typeof info.componentStack === "string") {
          Reflect.set(error, "componentStack", info.componentStack);
        }
      } catch {
        // The error object rejected the property. Report it without the stack.
      }
      ErrorUtils.reportFatalError(error);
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
  NitroUIRenderer.updateContainer(rootElement, reactContainer);
}
