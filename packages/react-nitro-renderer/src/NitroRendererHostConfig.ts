import createReconciler from "react-reconciler";
import type {
  YGNodeRef,
} from "react-nitro-yoga";

import type {
  ReactNitroReconcilerHostConfig,
  ReconcilerElementType,
  ReconcilerHostContext,
  ReconcilerProps,
} from "./types/ReactNitroReconcilerHostConfig";
import { DefaultEventPriority } from "react-reconciler/constants";
import type { View } from "./specs/View.nitro";
import { viewRegistry } from "./ViewRegistry";
import { getViewYogaNode } from "./getViewYogaNode";
import { arePropArraysEqual } from "./utils/arePropArraysEqual";
import type { ReactNode } from "react";
import type { ReactRoot } from "./types/ReactRoot";

const emptyHostContext: ReconcilerHostContext = {};

// React's host callbacks don't preserve the relationship between type, props,
// and instance. Erase it only here; React pairs each instance with its host type.
const reconcilerViewRegistry = viewRegistry as {
  factories: Partial<
    Record<ReconcilerElementType, (props: ReconcilerProps) => View>
  >;
  propSetters: Partial<
    Record<
      ReconcilerElementType,
      Record<string, (view: View, propValue: unknown, previousPropValue?: unknown) => void>
    >
  >;
};

export function createNitroRenderer(rootView: View) {
  let currentUpdatePriority = DefaultEventPriority;

  const yogaNodeToViewMap = new Map<YGNodeRef, View>();
  const yogaRootNode = getViewYogaNode(rootView);
  yogaNodeToViewMap.set(yogaRootNode, rootView);
  const portalRoots = new Set<ReactRoot>();

  const HostConfig: ReactNitroReconcilerHostConfig = {
    // As react is running on the UI thread, we can use mutation mode directly!
    supportsMutation: true,
    // If mutation is true, this has to be false
    supportsPersistence: false,
    // For now we just try to roll with react's own queueMicrotask implementation instead of building our own scheduler
    supportsMicrotasks: true,
    // This is a standalone renderer, not build on top of any other react renderer:
    isPrimaryRenderer: true,
    // TODO: false for now, but check if we can use this as a performance optimization, e.g. for first frame rendering after an app restart
    supportsHydration: false,

    // TODO: is there an optimization chance in passing props directly in the view constructor? this could avoid optional prop's boxing
    createInstance(type, props) {
      const viewFactory = reconcilerViewRegistry.factories[type];
      if (viewFactory == null) {
        throw new Error(`No view registered for type: ${type}`);
      }
      const viewInstance = viewFactory(props);
      const yogaNode = getViewYogaNode(viewInstance);
      yogaNodeToViewMap.set(yogaNode, viewInstance);

      updatePropsOnView(viewInstance, type, props);
      return viewInstance;
    },

    createTextInstance() {
      throw new Error(
        `This should never be reached as we use the performance optimized shouldSetTextContent. Have you passed string as a children to a non-text component?`,
      );
    },

    shouldSetTextContent(type) {
      if (type === "Text") {
        return true;
      }
      return false;
    },
    resetTextContent(_instance) {
      throw new Error(
        "This should never be reached, as text components stay as text in ReactNitro.",
      );
    },
    commitTextUpdate(textInstance, _oldText, newText) {
      textInstance.text = newText;
    },

    appendInitialChild: appendChild,

    appendChild,

    appendChildToContainer(container, child) {
      appendChild(container.rootView, child);
      if (container.rootView !== rootView) {
        portalRoots.add(container);
      }
    },

    insertBefore,

    insertInContainerBefore(container, child, beforeChild) {
      insertBefore(container.rootView, child, beforeChild);
      if (container.rootView !== rootView) {
        portalRoots.add(container);
      }
    },

    removeChild(parentInstance, child) {
      parentInstance.removeChild(child);
      const parentYogaNode = getViewYogaNode(parentInstance);
      const childYogaNode = getViewYogaNode(child);
      globalThis.yoga.YGNodeRemoveChild(parentYogaNode, childYogaNode);
    },

    removeChildFromContainer(container, child) {
      container.rootView.removeChild(child);
      const parentYogaNode = getViewYogaNode(container.rootView);
      const childYogaNode = getViewYogaNode(child);
      globalThis.yoga.YGNodeRemoveChild(parentYogaNode, childYogaNode);
      const childCount = yoga.YGNodeGetChildCount(parentYogaNode);
      if (childCount === 0) {
        if (container.rootView !== rootView) {
          performPortalLayout(container);
        }
        portalRoots.delete(container);
      }
    },

    detachDeletedInstance(instance) {
      // Break native gesture callback cycles, including callbacks that capture this view.
      instance.setGestureRecognizers(undefined);
      const yogaNode = getViewYogaNode(instance);
      yogaNodeToViewMap.delete(yogaNode);
      // TODO: eagerly "gc", figure out if this is a good idea performance wise
      // TODO: disabled for now, measure memory impact of this!
      // instance.dispose();
    },

    clearContainer(container) {
      portalRoots.delete(container);
      const rootYogaNode = getViewYogaNode(container.rootView);
      const childCount = globalThis.yoga.YGNodeGetChildCount(rootYogaNode);
      for (let index = childCount - 1; index >= 0; index--) {
        const childYogaNode = globalThis.yoga.YGNodeGetChild(rootYogaNode, index);
        const child = yogaNodeToViewMap.get(childYogaNode);
        if (child == null) {
          throw new Error("View not found for yoga node");
        }
        container.rootView.removeChild(child);
        globalThis.yoga.YGNodeRemoveChild(rootYogaNode, childYogaNode);
      }
      if (container.rootView !== rootView) {
        performPortalLayout(container);
      }
    },

    finalizeInitialChildren() {
      // Called when the render phase is finishing (next is committing it).
      // Returning false for now as at this point i don't see that there is any additional work we'd like to do.
      return false;
    },

    getRootHostContext() {
      // The reconciler uses null to represent a missing host context.
      return emptyHostContext;
    },
    getChildHostContext(parentHostContext) {
      return parentHostContext; // returning parent means opting out
    },

    getPublicInstance(instance) {
      return instance;
    },

    prepareForCommit() {
      return null;
    },
    resetAfterCommit() {
      performLayout();
      for (const container of portalRoots) {
        performPortalLayout(container);
      }
    },
    commitUpdate(instance, type, prevProps, nextProps) {
      updatePropsOnView(instance, type, nextProps, prevProps);
    },
    hideInstance(instance) {
      setInstanceHidden(instance, true);
    },
    unhideInstance(instance) {
      setInstanceHidden(instance, false);
    },

    preparePortalMount() {},

    scheduleTimeout(fn, delay) {
      return setTimeout(fn, delay ?? 0);
    },
    cancelTimeout(id) {
      clearTimeout(id);
    },
    noTimeout: -1,

    //#region scheduling
    setCurrentUpdatePriority(priority) {
      currentUpdatePriority = priority;
    },
    getCurrentUpdatePriority() {
      return currentUpdatePriority;
    },
    resolveUpdatePriority() {
      return currentUpdatePriority;
    },
    scheduleMicrotask(fn) {
      return globalThis.queueMicrotask(fn);
    },
    shouldAttemptEagerTransition() {
      // whether React should try rendering the current event’s transition synchronously.
      // returning true would force always sync rendering, maybe interesting to consider (basically disabling interrupted rendering phase)
      return false;
    },
    // react's scheduler performance tracking
    trackSchedulerEvent() {},
    resolveEventTimeStamp() {
      return performance.now();
    },
    resolveEventType() {
      return null;
    },
    requestPostPaintCallback() {
      // used for scheduling tracing
    },
    //#endregion

    //#region suspension
    maySuspendCommit() {
      return false;
    },
    preloadInstance() {
      return false;
    },
    startSuspendingCommit() {},
    suspendInstance() {},
    suspendOnActiveViewTransition() {
      // Nitro doesn't track active view transitions yet, so the commit can proceed immediately.
    },
    waitForCommitToBeReady() {
      return null;
    },
    //#endregion

    //#region not sure what those methods are yet
    getInstanceFromNode() {
      throw new Error("TODO: called getInstanceFromNode");
    },
    beforeActiveInstanceBlur() {},
    afterActiveInstanceBlur() {},
    prepareScopeUpdate() {
      throw new Error("TODO: called prepareScopeUpdate");
    },
    getInstanceFromScope() {
      throw new Error("TODO: called getInstanceFromScope");
    },
    //#endregion

    //#region irrelevant for mobile
    resetFormInstance() {},
    NotPendingTransition: null,
    HostTransitionContext: {
      $$typeof: Symbol.for("react.context"),
      // @ts-expect-error Wrongly typed, null is fine here
      Provider: null,
      // @ts-expect-error Wrongly typed, null is fine here
      Consumer: null,
      _currentValue: null,
      _currentValue2: null,
      _threadCount: 0,
    },
    //#endregion
  };

  let isLayoutPending = false;

  function requestLayout() {
    if (isLayoutPending) {
      return;
    }
    isLayoutPending = true;
    queueMicrotask(() => {
      if (isLayoutPending) {
        performLayout();
        for (const container of portalRoots) {
          performPortalLayout(container);
        }
      }
    });
  }

  function performPortalLayout(container: ReactRoot) {
    const node = getViewYogaNode(container.rootView);
    yoga.YGNodeCalculateLayout(node, Number.NaN, Number.NaN, yoga.YGDirectionLTR);
    const hasNewLayout = yoga.YGNodeGetHasNewLayout(node);
    if (hasNewLayout) {
      const width = yoga.YGNodeLayoutGetWidth(node);
      const height = yoga.YGNodeLayoutGetHeight(node);
      container.rootView.setFrame({ x: 0, y: 0, width: width, height: height });
      yoga.YGNodeSetHasNewLayout(node, false);
    }
    const childCount = yoga.YGNodeGetChildCount(node);
    for (let index = 0; index < childCount; index++) {
      const child = yoga.YGNodeGetChild(node, index);
      applyLayout(child);
    }
  }

  function performLayout() {
    isLayoutPending = false;
    const start = performance.now();
    const rootViewNode = getViewYogaNode(rootView);
    const { width, height } = rootView.getFrame();
    yoga.YGNodeStyleSetWidth(rootViewNode, width);
    yoga.YGNodeStyleSetHeight(rootViewNode, height);
    globalThis.yoga.YGNodeCalculateLayout(
      rootViewNode,
      width,
      height,
      yoga.YGDirectionLTR,
    );
    const end = performance.now();
    console.log(`Layout calculation took ${end - start} ms`);
    applyLayout(rootViewNode);
    const applicationEnd = performance.now();
    console.log(`Layout application took ${applicationEnd - end} ms`);
  }

  function applyLayout(node: YGNodeRef): void {
    const hasNewLayout = yoga.YGNodeGetHasNewLayout(node);
    if (hasNewLayout === false) {
      return;
    }

    const x = yoga.YGNodeLayoutGetLeft(node);
    const y = yoga.YGNodeLayoutGetTop(node);
    const width = yoga.YGNodeLayoutGetWidth(node);
    const height = yoga.YGNodeLayoutGetHeight(node);

    const view = yogaNodeToViewMap.get(node);
    if (view == null) {
      throw new Error("View not found for yoga node");
    }
    view.setFrame({ x, y, width, height });
    yoga.YGNodeSetHasNewLayout(node, false);

    const childCount = yoga.YGNodeGetChildCount(node);
    for (let index = 0; index < childCount; index++) {
      const child = yoga.YGNodeGetChild(node, index);
      applyLayout(child);
    }
  }

  const reconciler = createReconciler(HostConfig);
  if (__DEV__ === true) {
    reconciler.injectIntoDevTools();
  }

  function createPortal(children: ReactNode, container: ReactRoot, key: string) {
    return reconciler.createPortal(children, container, null, key);
  }

  function flushSync(update: () => void) {
    if (reconciler.isAlreadyRendering()) {
      throw new Error("Cannot flush React updates during a render or commit.");
    }
    reconciler.flushSyncFromReconciler(update);
  }

  function requestPortalLayout(container: ReactRoot) {
    queueMicrotask(() => {
      if (portalRoots.has(container)) {
        performPortalLayout(container);
      }
    });
  }

  return {
    reconciler: reconciler,
    requestLayout: requestLayout,
    createPortal: createPortal,
    flushSync: flushSync,
    requestPortalLayout: requestPortalLayout,
  };
}

function setInstanceHidden(instance: View, hidden: boolean): void {
  const node = getViewYogaNode(instance);
  const display = hidden ? yoga.YGDisplayNone : yoga.YGDisplayFlex;
  yoga.YGNodeStyleSetDisplay(node, display);
  instance.setHidden(hidden);
}

function appendChild(parent: View, child: View): void {
  const parentYogaNode = getViewYogaNode(parent);
  const childYogaNode = getViewYogaNode(child);
  const previousParent = child.parent;

  parent.appendChild(child);
  detachYogaChild(previousParent, childYogaNode);
  const index = yoga.YGNodeGetChildCount(parentYogaNode);
  yoga.YGNodeInsertChild(parentYogaNode, childYogaNode, index);
}

function insertBefore(parent: View, child: View, beforeChild: View): void {
  const parentYogaNode = getViewYogaNode(parent);
  const childYogaNode = getViewYogaNode(child);
  const beforeChildYogaNode = getViewYogaNode(beforeChild);
  if (childYogaNode === beforeChildYogaNode) {
    return;
  }

  const childCount = yoga.YGNodeGetChildCount(parentYogaNode);
  let insertionIndex = 0;
  for (let index = 0; index < childCount; index++) {
    const sibling = yoga.YGNodeGetChild(parentYogaNode, index);
    if (sibling === beforeChildYogaNode) {
      const previousParent = child.parent;
      parent.insertBefore(child, beforeChild);
      detachYogaChild(previousParent, childYogaNode);
      yoga.YGNodeInsertChild(parentYogaNode, childYogaNode, insertionIndex);
      return;
    }
    // Moving a child removes its old slot before the insertion takes place.
    if (sibling !== childYogaNode) {
      insertionIndex++;
    }
  }

  throw new Error("Cannot insert child: beforeChild is not a child of the parent");
}

function detachYogaChild(parent: View | undefined, child: YGNodeRef): void {
  if (parent == null) {
    return;
  }
  const parentYogaNode = getViewYogaNode(parent);
  const owner = yoga.YGNodeGetOwner(child);
  if (owner === parentYogaNode) {
    yoga.YGNodeRemoveChild(parentYogaNode, child);
  }
}

const updatePropsOnView = ((
  view: View,
  type: ReconcilerElementType,
  props: ReconcilerProps,
  prevProps?: ReconcilerProps,
) => {
  const propSetters = reconcilerViewRegistry.propSetters[type]

  // Check if a prop has been removed
  if (prevProps != null) {
    for (const key in prevProps) {
      if (key in props) {
        continue
      }
      if (prevProps[key] === undefined) {
        continue
      }
      // Prop was reset / removed:
      const propSetter = propSetters?.[key]
      if (propSetter != null) {
        propSetter(view, undefined, prevProps[key])
      }
    }
  }

  // A performance benchmark showed that Hermes favored scanning present keys
  // over Object.keys() allocations or checking every supported prop.
  for (const key in props) {
    const propSetter = propSetters?.[key]
    if (propSetter == null) {
      continue
    }
    const propValue = props[key]
    const previousPropValue = prevProps?.[key]
    if (propValue === previousPropValue) {
      continue
    }
    const isArray = Array.isArray(propValue)
    const wasArray = Array.isArray(previousPropValue)
    if (isArray && wasArray) {
      const sameArray = arePropArraysEqual(propValue, previousPropValue)
      if (sameArray) {
        continue
      }
    }
    propSetter(view, propValue, previousPropValue)
  }
  view.afterUpdate();
});
