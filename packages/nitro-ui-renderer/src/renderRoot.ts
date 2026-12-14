import { createNitroRenderer } from "./NitroRendererHostConfig";
import type { ViewController } from "./specs/ViewController.nitro";
import type { ReactRoot } from "./types/ReactRoot";
import { createElement } from "react";
import { RootProviders } from "./RootProviders";

export interface UncaughtErrorInfo {
  componentStack?: string | null;
}

export type UncaughtErrorListener = (
  error: unknown,
  info: UncaughtErrorInfo,
) => void;

const uncaughtErrorListeners = new Set<UncaughtErrorListener>();

export function addUncaughtErrorListener(
  listener: UncaughtErrorListener,
): () => void {
  uncaughtErrorListeners.add(listener);
  return () => {
    uncaughtErrorListeners.delete(listener);
  };
}

function formatUncaughtError(error: unknown): string {
  if (error instanceof Error) {
    return error.stack ?? `${error.name}: ${error.message}`;
  }
  return String(error);
}

function reportUncaughtRendererError(
  error: unknown,
  info: UncaughtErrorInfo,
): void {
  for (const listener of uncaughtErrorListeners) {
    try {
      listener(error, info);
    } catch (listenerError) {
      console.error("NitroUI Uncaught Error Listener failed:", listenerError);
    }
  }
  const nativeReporter = globalThis.__nitroUIReportUncaughtError;
  if (typeof nativeReporter === "function") {
    nativeReporter("ReactRenderer", formatUncaughtError(error));
  }
}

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
      console.error("NitroUI Renderer Error:", error, info);
      reportUncaughtRendererError(error, info);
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
    children: reactElement,
  });
  NitroUIRenderer.updateContainer(rootElement, reactContainer);
}
