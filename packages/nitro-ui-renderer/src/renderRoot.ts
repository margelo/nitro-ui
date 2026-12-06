import { createFirstReactHostTask } from "nitro-ui-runtime/internal/reactHostTask";
import { createNitroRenderer } from "./NitroRendererHostConfig";
import type { ViewController } from "./specs/ViewController.nitro";
import type { ReactRoot } from "./types/ReactRoot";
import { createElement } from "react";
import { RootContext } from "./contexts/RootContext";
import { RootLayoutContext } from "./contexts/RootLayoutContext";
import { RendererContext } from "./contexts/RendererContext";

function updateRoot(
  reactElement: React.ReactElement,
  rootViewController: ViewController,
  firstScheduleMicrotask?: (callback: () => void) => void,
) {
  const reactRootView: ReactRoot = {
    rootView: rootViewController.view,
  };
  const renderer = createNitroRenderer(reactRootView.rootView, firstScheduleMicrotask);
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

export function renderRoot(
  reactElement: React.ReactElement,
  rootViewController: ViewController,
) {
  updateRoot(reactElement, rootViewController);
}

export function renderAppRoot(
  reactElement: React.ReactElement,
  rootViewController: ViewController,
): () => void {
  const firstTask = createFirstReactHostTask();
  updateRoot(reactElement, rootViewController, firstTask.scheduleMicrotask);
  return firstTask.run;
}
