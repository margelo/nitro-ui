import type ReactReconciler from "react-reconciler";
import type { View } from "../specs/View.nitro";
import type { Label } from "../specs/Label.nitro";
import type { ViewPropsMap } from "./ViewPropsUpdater";
import type { ReactRoot } from "./ReactRoot";

export type { ViewPropsMap, ViewPropsUpdater } from "./ViewPropsUpdater";

export type ReconcilerElementType = keyof ViewPropsMap;

export type ReconcilerProps = Record<string, unknown> //ViewPropsMap[ReconcilerElementType];

export type ReconcilerHostContext = Readonly<{}>

export type ReactNitroReconcilerHostConfig = ReactReconciler.HostConfig<
  // type - react transforms <MyHostComp> to a "MyHostComp" string
  ReconcilerElementType,
  // props - the union of built-in host component props
  ReconcilerProps,
  // container - the renderer's root destination
  ReactRoot,
  // Instance - instances of host elements
  View,
  // TextInstance - React distinguishes text from other elements
  Label,
  // ActivityInstance - only used for hydration
  never,
  // Suspense instance
  View | Label,
  // TODO: Hydratable instance
  never, // TODO: can we leverage hydration somehow (fast first app render from previous state?)
  // FormInstance
  never,
  // PublicInstance,
  View | Label,
  // TODO: HostContext - Context provided to the host components. not decided yet.
  ReconcilerHostContext,
  // ChildSet - only used in persistence/none-mutation node (e.g. fabric)
  never,
  // TODO: TimeoutHandle - used for scheduling timeouts
  ReturnType<typeof setTimeout>,
  // NoTimeout  tbh no clue what this is
  -1,
  // TransitionStatus - Seems to be only used by ReactDOM for form actions
  null,
  // SuspendedState - returned by startSuspendingCommit
  undefined,
  // RendererInspectionConfig - extra DevTools config
  null,
  // FormStateMarkerInstance - only used for hydration
  never,
  // HoistableRoot - only used by ReactDOM
  never,
  // Resource - only used by ReactDOM
  never
>
