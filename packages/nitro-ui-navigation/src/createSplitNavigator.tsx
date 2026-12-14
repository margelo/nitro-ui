import {
  createNavigatorFactory,
  NavigationProvider,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type ParamListBase,
  type TypedNavigator,
} from '@react-navigation/core'
import { StackActions, type StackActionHelpers, type StackNavigationState, type StackRouterOptions } from '@react-navigation/routers'
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRootContext } from 'nitro-ui-renderer'
import { NativeSplitHost } from './NativeSplitHost'
import { StackScreen } from './StackScreen'
import { NavigationSplit, type SplitBehavior, type SplitDisplayMode } from './specs/NavigationSplit.nitro'
import type { SplitNavigationOptions } from './SplitNavigationOptions'
import type { SplitNavigationProp } from './SplitNavigationProp'
import { SplitRouter, type SplitActionHelpers } from './SplitRouter'
import { shownDisplayMode, SplitViewContext, useSplitLayout } from './useSplitView'

type NavigatorProps = DefaultNavigatorOptions<
  ParamListBase, undefined, StackNavigationState<ParamListBase>,
  SplitNavigationOptions, {}, SplitNavigationProp<ParamListBase>
> & StackRouterOptions & {
  /** Set to `true` to keep every route on one stack even when the sidebar and detail fit side by side. */
  collapsed?: boolean
  /** How the sidebar and detail are arranged when both fit. Defaults to `automatic`. Android shows the sidebar beside the detail unless this is `detailOnly`. */
  displayMode?: SplitDisplayMode
  /**
   * Called with the new arrangement when it changes while the sidebar and detail both fit:
   * when the user shows or hides the sidebar, when the system rearranges them for a new window size or for the inspector, and after `displayMode` changes.
   * Storing it back into `displayMode` replaces the system's choices with a fixed one.
   */
  onDisplayModeChange?: (displayMode: Exclude<SplitDisplayMode, 'automatic'>) => void
  /** How showing the sidebar affects the detail. Defaults to `automatic`. iOS only. */
  splitBehavior?: SplitBehavior
  /** Whether the navigation bar shows the system button that shows and hides the sidebar. Defaults to `true`. iOS only. */
  showsSidebarToggle?: boolean
  /** The sidebar's preferred width in points. Defaults to the system's on iOS and to 320 on Android. */
  sidebarWidth?: number
  /** The narrowest the sidebar can get, in points. Defaults to the system's. */
  minimumSidebarWidth?: number
  /** The widest the sidebar can get, in points. Defaults to the system's. */
  maximumSidebarWidth?: number
  /** The inspector column's width in points. Defaults to the system's on iOS, where it needs iOS 26, and to 320 on Android. */
  inspectorWidth?: number
  /**
   * The least width the detail keeps, in points. Defaults to the system's on iOS, where it needs iOS 26, and to 320 on Android.
   * iOS keeps it beside the sidebar and the inspector. Android goes by it for the inspector: whether that gets a column, and whether the sidebar stays beside it.
   */
  minimumDetailWidth?: number
  /** Shown beside the sidebar while no other screen is open. Inside it, `useNavigation()` returns the sidebar's navigation object. It is no route, so it can't contain a navigator. */
  placeholder?: ReactNode
}

// React renders nothing for these, and `enabled && <Pane />` gives one of them while `enabled` is false.
function isInspector(node: ReactNode) {
  return node !== undefined && node !== null && typeof node !== 'boolean' && node !== ''
}

function SplitNavigator({ collapsed = false, displayMode = 'automatic', onDisplayModeChange, splitBehavior = 'automatic', showsSidebarToggle = true, sidebarWidth, minimumSidebarWidth, maximumSidebarWidth, inspectorWidth, minimumDetailWidth, placeholder, ...props }: NavigatorProps) {
  const { state, navigation, descriptors, render } = useNavigationBuilder<
    StackNavigationState<ParamListBase>, StackRouterOptions,
    StackActionHelpers<ParamListBase> & SplitActionHelpers<ParamListBase>, SplitNavigationOptions, {}
  >(SplitRouter, props)
  const parent = useRootContext()
  const [split] = useState(() => new NavigationSplit())
  const splitLayout = useSplitLayout(split, collapsed)
  const [showsInspector, setShowsInspector] = useState(false)
  // The screen that showInspector() was called on, until it is known whether that screen has an inspector.
  const [inspectorRequest, setInspectorRequest] = useState<{ key: string } | undefined>(undefined)

  useLayoutEffect(() => {
    split.attachTo(parent)
    return () => { split.removeFromParent() }
  }, [split, parent])

  useLayoutEffect(() => {
    const subscription = split.addOnPopListener((count) => {
      const popped = navigation.getState().routes.slice(-count)
      const action = StackActions.pop(count)
      navigation.dispatch({ ...action, target: state.key })
      // A screen can refuse to leave in `beforeRemove`, and can open another screen as it does. On iOS the native split has popped it by now, so it shows React's screens again.
      const routes = navigation.getState().routes
      const kept = popped.some((route) => routes.some((other) => other.key === route.key))
      if (kept) {
        split.restoreScreens()
      }
    })
    return () => { subscription.remove() }
  }, [split, navigation, state.key])

  useLayoutEffect(() => {
    if (onDisplayModeChange === undefined) return
    const subscription = split.addOnDisplayModeChangedListener((mode) => onDisplayModeChange(shownDisplayMode(mode)))
    return () => { subscription.remove() }
  }, [split, onDisplayModeChange])

  useLayoutEffect(() => {
    const subscription = split.addOnInspectorHiddenListener(() => setShowsInspector(false))
    return () => { subscription.remove() }
  }, [split])

  const focused = state.routes[state.index]
  const focusedDescriptor = focused === undefined ? undefined : descriptors[focused.key]
  const inspector = focusedDescriptor?.options.inspector
  const hasInspector = isInspector(inspector)
  const requested = inspectorRequest === undefined ? undefined : descriptors[inspectorRequest.key]
  const isRequestShown = requested !== undefined && isInspector(requested.options.inspector)
  const isInspectorVisible = (showsInspector || isRequestShown) && hasInspector
  const inspectorRoutes = useRef<ReadonlySet<string>>(new Set())
  useLayoutEffect(() => {
    const keys = state.routes.filter((route) => isInspector(descriptors[route.key]?.options.inspector)).map((route) => route.key)
    inspectorRoutes.current = new Set(keys)
  })
  useLayoutEffect(() => {
    if (inspectorRequest === undefined) return
    if (isRequestShown) {
      setShowsInspector(true)
      setInspectorRequest(undefined)
      return
    }
    // The screen can still set its inspector in a layout effect, which React renders before this runs.
    queueMicrotask(() => {
      setInspectorRequest((current) => (current === inspectorRequest ? undefined : current))
      if (inspectorRoutes.current.has(inspectorRequest.key)) {
        setShowsInspector(true)
      }
    })
  }, [inspectorRequest, isRequestShown])
  const showSidebar = useCallback(() => split.showSidebar(), [split])
  const hideSidebar = useCallback(() => split.hideSidebar(), [split])
  // It goes by the screen focused when it is called, also when the same update goes on to another screen.
  const showInspector = useCallback(() => {
    const current = navigation.getState()
    const route = current.routes[current.index]
    if (route !== undefined) {
      setInspectorRequest({ key: route.key })
    }
  }, [navigation])
  const hideInspector = useCallback(() => {
    setInspectorRequest(undefined)
    setShowsInspector(false)
  }, [])
  const splitView = useMemo(() => ({
    isCollapsed: splitLayout.isCollapsed,
    displayMode: splitLayout.displayMode,
    showSidebar: showSidebar,
    hideSidebar: hideSidebar,
    isInspectorVisible: isInspectorVisible,
    showInspector: showInspector,
    hideInspector: hideInspector,
  }), [splitLayout, showSidebar, hideSidebar, isInspectorVisible, showInspector, hideInspector])

  const screens = state.routes.map((route) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    const title = descriptor.options.title ?? route.name
    const headerShown = descriptor.options.headerShown ?? true
    const element = descriptor.render()
    return <StackScreen key={route.key} title={title} headerShown={headerShown} headerTintColor={descriptor.options.headerTintColor} presentation="card" onAndroidBackPress={descriptor.options.onAndroidBackPress} sharedElementId={undefined} sheetAllowedDetents={undefined} sheetInitialDetentIndex={undefined} sheetGrabberVisible={undefined} sheetCornerRadius={undefined} tabBarImage={undefined} tabBarSFSymbol={undefined} tabBarSelectedImage={undefined} tabBarSelectedSFSymbol={undefined} tabBarBadge={undefined} tabBarButtonTestID={undefined}>{element}</StackScreen>
  })
  const sidebar = state.routes[0]
  const sidebarDescriptor = sidebar === undefined ? undefined : descriptors[sidebar.key]
  // The screen shown in place of a detail is no route, so it navigates as the sidebar that it sits beside.
  let placeholderContent: ReactNode
  if (sidebarDescriptor === undefined) {
    placeholderContent = placeholder
  } else {
    placeholderContent = <NavigationProvider route={sidebarDescriptor.route} navigation={sidebarDescriptor.navigation}>{placeholder}</NavigationProvider>
  }
  // The inspector belongs to the focused screen, so it navigates as that screen and starts over for the next one.
  let inspectorContent: ReactNode
  if (focusedDescriptor === undefined || !hasInspector) {
    inspectorContent = null
  } else {
    inspectorContent = <NavigationProvider key={focusedDescriptor.route.key} route={focusedDescriptor.route} navigation={focusedDescriptor.navigation}>{inspector}</NavigationProvider>
  }
  const inspectorTitle = focusedDescriptor?.options.inspectorTitle ?? ''
  // The native host takes the screen shown in place of a detail first and the inspector second, so both come before the routes.
  // The first shows its bar like the sidebar does, because the system button that brings a hidden sidebar back goes there. The inspector takes the tint of the screen it is about.
  const content = (
    <NativeSplitHost split={split} collapsed={collapsed} displayMode={displayMode} splitBehavior={splitBehavior} showsSidebarToggle={showsSidebarToggle} sidebarWidth={sidebarWidth} minimumSidebarWidth={minimumSidebarWidth} maximumSidebarWidth={maximumSidebarWidth} inspectorVisible={isInspectorVisible} inspectorWidth={inspectorWidth} minimumDetailWidth={minimumDetailWidth} layout={{ flex: 1 }}>
      <StackScreen key="placeholder" title="" headerShown={sidebarDescriptor?.options.headerShown ?? true} headerTintColor={sidebarDescriptor?.options.headerTintColor} presentation="card" sharedElementId={undefined} sheetAllowedDetents={undefined} sheetInitialDetentIndex={undefined} sheetGrabberVisible={undefined} sheetCornerRadius={undefined} tabBarImage={undefined} tabBarSFSymbol={undefined} tabBarSelectedImage={undefined} tabBarSelectedSFSymbol={undefined} tabBarBadge={undefined} tabBarButtonTestID={undefined}>{placeholderContent}</StackScreen>
      <StackScreen key="inspector" title={inspectorTitle} headerShown={true} headerTintColor={focusedDescriptor?.options.headerTintColor} presentation="modal" sharedElementId={undefined} sheetAllowedDetents={undefined} sheetInitialDetentIndex={undefined} sheetGrabberVisible={undefined} sheetCornerRadius={undefined} tabBarImage={undefined} tabBarSFSymbol={undefined} tabBarSelectedImage={undefined} tabBarSelectedSFSymbol={undefined} tabBarBadge={undefined} tabBarButtonTestID={undefined}>{inspectorContent}</StackScreen>
      {screens}
    </NativeSplitHost>
  )
  return render(<SplitViewContext.Provider value={splitView}>{content}</SplitViewContext.Provider>)
}

type SplitTypeBag<ParamList extends ParamListBase> = {
  ParamList: ParamList
  NavigatorID: undefined
  State: StackNavigationState<ParamList>
  ScreenOptions: SplitNavigationOptions
  EventMap: {}
  NavigationList: { [RouteName in keyof ParamList]: SplitNavigationProp<ParamList, RouteName> }
  Navigator: typeof SplitNavigator
}

/** Creates a native split navigator backed by React Navigation's router. Its first route is the sidebar. */
export const createSplitNavigator: <ParamList extends ParamListBase>() => TypedNavigator<SplitTypeBag<ParamList>> =
  createNavigatorFactory(SplitNavigator)
