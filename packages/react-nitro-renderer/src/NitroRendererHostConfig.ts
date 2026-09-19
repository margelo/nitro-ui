import createReconciler from "react-reconciler";
import type {
  YGAlign,
  YGFlexDirection,
  YGJustify,
  YGNodeRef,
} from "react-nitro-yoga";

import type { ReactNitroReconcilerHostConfig } from "./types/shared";
import { DefaultEventPriority } from "react-reconciler/constants";
import type { View } from "./specs/View.nitro";
import {
  viewRegistry,
  yogaStylePropKeys,
  type YogaStyleProps,
} from "./ViewRegistry";
import { HybridLabelConstructor } from "./specs/Label.nitro";
import { getViewYogaNode } from "./components/View";

type YogaStyleValues = Required<YogaStyleProps>;

// These constants are generated from the pinned Yoga headers.
const flexDirectionMap: Record<
  YogaStyleValues["flexDirection"],
  YGFlexDirection
> = {
  column: yoga.YGFlexDirectionColumn,
  "column-reverse": yoga.YGFlexDirectionColumnReverse,
  row: yoga.YGFlexDirectionRow,
  "row-reverse": yoga.YGFlexDirectionRowReverse,
};

const alignItemsMap: Record<YogaStyleValues["alignItems"], YGAlign> = {
  "flex-start": yoga.YGAlignFlexStart,
  center: yoga.YGAlignCenter,
  "flex-end": yoga.YGAlignFlexEnd,
  stretch: yoga.YGAlignStretch,
  baseline: yoga.YGAlignBaseline,
};

// Only alignSelf supports inheriting the parent's alignItems through "auto".
const alignSelfMap: Record<YogaStyleValues["alignSelf"], YGAlign> = {
  auto: yoga.YGAlignAuto,
  ...alignItemsMap,
};

const justifyContentMap: Record<
  YogaStyleValues["justifyContent"],
  YGJustify
> = {
  "flex-start": yoga.YGJustifyFlexStart,
  center: yoga.YGJustifyCenter,
  "flex-end": yoga.YGJustifyFlexEnd,
  "space-between": yoga.YGJustifySpaceBetween,
  "space-around": yoga.YGJustifySpaceAround,
  "space-evenly": yoga.YGJustifySpaceEvenly,
};

export function createNitroRenderer(rootView: View) {
  let currentUpdatePriority = DefaultEventPriority;

  const yogaNodeToViewMap = new Map<YGNodeRef, View>();
  const yogaRootNode = getViewYogaNode(rootView);
  yogaNodeToViewMap.set(yogaRootNode, rootView);
  // TODO: i guess the root node can change its dimensions (e.g. iPhone Duo / landscape orientation)
  yoga.YGNodeStyleSetWidth(yogaRootNode, rootView.frame.width);
  yoga.YGNodeStyleSetHeight(yogaRootNode, rootView.frame.height);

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

    createInstance(type, props) {
      const viewFactory = viewRegistry[type];
      if (viewFactory == null) {
        throw new Error(`No view registered for type: ${type}`);
      }
      const viewInstance = viewFactory(props);
      const yogaNode = getViewYogaNode(viewInstance);
      yogaNodeToViewMap.set(yogaNode, viewInstance);

      updatePropsOnView(viewInstance, props);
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

    appendInitialChild(parentInstance, child) {
      parentInstance.appendChild(child);
      const parentYogaNode = getViewYogaNode(parentInstance);
      const childYogaNode = getViewYogaNode(child);
      globalThis.yoga.YGNodeInsertChild(parentYogaNode, childYogaNode, 0);
      // inserting at 0 shifts childs to the right, check if this is correct, or if we need to use YGNodeGetChildCount
    },

    appendChild(parentInstance, child) {
      parentInstance.appendChild(child);
      const parentYogaNode = getViewYogaNode(parentInstance);
      const childYogaNode = getViewYogaNode(child);
      globalThis.yoga.YGNodeInsertChild(parentYogaNode, childYogaNode, 0);
    },

    appendChildToContainer(container, child) {
      container.rootView.appendChild(child);
      const parentYogaNode = getViewYogaNode(container.rootView);
      const childYogaNode = getViewYogaNode(child);
      globalThis.yoga.YGNodeInsertChild(parentYogaNode, childYogaNode, 0);
    },

    insertBefore(parentInstance, child, beforeChild) {
      parentInstance.insertBefore(child, beforeChild);
      const parentYogaNode = getViewYogaNode(parentInstance);
      const childYogaNode = getViewYogaNode(child);
      const beforeChildYogaNode = getViewYogaNode(beforeChild);
      const index = globalThis.yoga.YGNodeGetChildCount(parentYogaNode);
      for (let i = 0; i < index; i++) {
        if (
          globalThis.yoga.YGNodeGetChild(parentYogaNode, i) ===
          beforeChildYogaNode
        ) {
          globalThis.yoga.YGNodeInsertChild(parentYogaNode, childYogaNode, i);
          break;
        }
      }
    },

    insertInContainerBefore(container, child, beforeChild) {
      container.rootView.insertBefore(child, beforeChild);
      const parentYogaNode = getViewYogaNode(container.rootView);
      const childYogaNode = getViewYogaNode(child);
      const beforeChildYogaNode = getViewYogaNode(beforeChild);
      const index = globalThis.yoga.YGNodeGetChildCount(parentYogaNode);
      for (let i = 0; i < index; i++) {
        if (
          globalThis.yoga.YGNodeGetChild(parentYogaNode, i) ===
          beforeChildYogaNode
        ) {
          globalThis.yoga.YGNodeInsertChild(parentYogaNode, childYogaNode, i);
          break;
        }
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
    },

    detachDeletedInstance(instance) {
      // TODO: eagerly "gc", figure out if this is a good idea performance wise
      instance.dispose();
      const yogaNode = getViewYogaNode(instance);
      yogaNodeToViewMap.delete(yogaNode);
    },

    clearContainer(container) {
      container.clear();
    },

    finalizeInitialChildren() {
      // Called when the render phase is finishing (next is committing it).
      // Returning false for now as at this point i don't see that there is any additional work we'd like to do.
      return false;
    },

    getRootHostContext() {
      return null; // not sure if we are going to use that anywhere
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
    resetAfterCommit(container) {
      // called right after React has performed the tree mutations, but before layout effects

      // Calculate the layout
      const rootView = container.rootView;
      const rootViewNode = getViewYogaNode(rootView);
      const { width, height } = container.rootView.frame;
      globalThis.yoga.YGNodeCalculateLayout(
        rootViewNode,
        width,
        height,
        yoga.YGDirectionLTR,
      );
      // Iterate over all dirty nodes and update the corresponding views with the calculated layout.
      applyLayout(rootViewNode);
    },
    commitUpdate(instance, _type, _prevProps, nextProps) {
      updatePropsOnView(instance, nextProps);
    },

    preparePortalMount() {
      // not used in ReactNitro yet
    },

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
    view.frame = { x, y, width, height };
    yoga.YGNodeSetHasNewLayout(node, false);
    console.log(view, view.frame);

    const childCount = yoga.YGNodeGetChildCount(node);
    for (let index = 0; index < childCount; index++) {
      const child = yoga.YGNodeGetChild(node, index);
      applyLayout(child);
    }
  }

  return createReconciler(HostConfig);
}

function keyIsYogaProp(key: string): key is keyof YogaStyleProps {
  return yogaStylePropKeys.has(key as keyof YogaStyleProps);
}

function updatePropsOnView(view: View, props: Record<string, unknown>) {
  for (const key in props) {
    if (key === "children") {
      if (
        typeof props.children === "string" &&
        view instanceof HybridLabelConstructor
      ) {
        view.text = props.children;
      }
      continue;
    }

    // TODO: maybe we can have setter functions for props?
    if (keyIsYogaProp(key)) {
      const yoga = globalThis.yoga;
      const viewYogaNode = getViewYogaNode(view);
      if (key === "flex") {
        // TODO: this is shit with the as cast, this must be properly typed from the start
        const flex = props[key] as number;
        yoga.YGNodeStyleSetFlex(viewYogaNode, flex);
      } else if (key === "flexDirection") {
        const flexDirectionRaw = props[key] as YogaStyleValues["flexDirection"];
        const flexDirection = flexDirectionMap[flexDirectionRaw];
        if (flexDirection === undefined) {
          throw new Error(`Invalid flexDirection value: ${flexDirectionRaw}`);
        }
        yoga.YGNodeStyleSetFlexDirection(viewYogaNode, flexDirection);
      } else if (key === "justifyContent") {
        const justifyContentRaw = props[key] as YogaStyleValues["justifyContent"];
        const justifyContent = justifyContentMap[justifyContentRaw];
        if (justifyContent === undefined) {
          throw new Error(`Invalid justifyContent value: ${justifyContentRaw}`);
        }
        yoga.YGNodeStyleSetJustifyContent(viewYogaNode, justifyContent);
      } else if (key === "alignItems") {
        const alignItemsRaw = props[key] as YogaStyleValues["alignItems"];
        const alignItems = alignItemsMap[alignItemsRaw];
        if (alignItems === undefined) {
          throw new Error(`Invalid alignItems value: ${alignItemsRaw}`);
        }
        yoga.YGNodeStyleSetAlignItems(viewYogaNode, alignItems);
      } else if (key === "alignSelf") {
        const alignSelfRaw = props[key] as YogaStyleValues["alignSelf"];
        const alignSelf = alignSelfMap[alignSelfRaw];
        if (alignSelf === undefined) {
          throw new Error(`Invalid alignSelf value: ${alignSelfRaw}`);
        }
        yoga.YGNodeStyleSetAlignSelf(viewYogaNode, alignSelf);
      } else if (key === "width") {
        const width = props[key] as number;
        yoga.YGNodeStyleSetWidth(viewYogaNode, width);
      } else if (key === "height") {
        const height = props[key] as number;
        yoga.YGNodeStyleSetHeight(viewYogaNode, height);
      }
      continue;
    }

    // @ts-expect-error
    view[key] = props[key];

    if (key === "backgroundColor") {
      view.setBackgroundColor(props[key] as number);
    }
  }
}
