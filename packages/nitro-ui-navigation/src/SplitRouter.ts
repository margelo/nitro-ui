import {
  StackActions,
  StackRouter,
  type CommonNavigationAction,
  type ParamListBase,
  type Router,
  type RouterConfigOptions,
  type StackActionType,
  type StackNavigationState,
  type StackRouterOptions,
} from '@react-navigation/routers'

type ShowDetailAction = {
  type: 'SHOW_DETAIL'
  payload: { name: string; params?: object }
  source?: string
  target?: string
}

type SplitActionType = StackActionType | ShowDetailAction

type SplitRoute = StackNavigationState<ParamListBase>['routes'][number]

/** Navigation commands a split navigator adds to those of a stack. */
export type SplitActionHelpers<ParamList extends ParamListBase> = {
  /**
   * Show a screen beside the sidebar, closing the screens opened from it before. One already open for the same id stays open.
   *
   * @param screen Name of the route to show.
   * @param [params] Params object for the route.
   */
  showDetail<RouteName extends keyof ParamList>(
    ...args: RouteName extends unknown
      ? undefined extends ParamList[RouteName]
        ? [screen: RouteName, params?: ParamList[RouteName]]
        : [screen: RouteName, params: ParamList[RouteName]]
      : never
  ): void
}

const SplitActions = {
  ...StackActions,
  showDetail(name: string, params?: object): ShowDetailAction {
    return { type: 'SHOW_DETAIL', payload: { name: name, params: params } }
  },
}

/** A stack router whose first route is the sidebar. */
export function SplitRouter(options: StackRouterOptions): Router<StackNavigationState<ParamListBase>, CommonNavigationAction | SplitActionType> {
  const stack = StackRouter(options)
  // With no initial route named, a stack starts on the navigator's first screen, which is the sidebar.
  const sidebarStack = StackRouter({})
  // An initial route, a link, a parent navigator or an action on the sidebar itself can leave the state starting on another screen.
  // That screen then opens from the sidebar: the one the state had, or a new one.
  const withSidebar = (state: StackNavigationState<ParamListBase>, config: RouterConfigOptions, previous?: SplitRoute) => {
    const first = state.routes[0]
    if (first === undefined || first.name === config.routeNames[0]) {
      return state
    }
    // A reset can name the sidebar's own route after others. It moves to the front, and the others stay open from it.
    const named = state.routes.find((route) => route.key === previous?.key)
    if (named !== undefined) {
      const routes = [named, ...state.routes.filter((route) => route !== named)]
      return { ...state, index: routes.length - 1, routes: routes }
    }
    let sidebar: SplitRoute | undefined
    if (previous?.name === config.routeNames[0]) {
      sidebar = previous
    } else {
      sidebar = sidebarStack.getInitialState(config).routes[0]
    }
    if (sidebar === undefined) {
      return state
    }
    return { ...state, index: state.index + 1, routes: [sidebar, ...state.routes] }
  }
  return {
    ...stack,
    actionCreators: SplitActions,
    getInitialState(config) {
      return withSidebar(stack.getInitialState(config), config)
    },
    getRehydratedState(partialState, config) {
      return withSidebar(stack.getRehydratedState(partialState, config), config)
    },
    getStateForRouteNamesChange(state, config) {
      const next = stack.getStateForRouteNamesChange(state, config)
      // When the screens change order, an open route of the new sidebar's name becomes the sidebar, and the routes start from it.
      const position = next.routes.findIndex((route) => route.name === config.routeNames[0])
      if (position > 0) {
        const routes = next.routes.slice(position)
        return { ...next, index: routes.length - 1, routes: routes }
      }
      return withSidebar(next, config)
    },
    getStateForRouteFocus(state, key) {
      // The sidebar stays on screen beside a detail, so a navigator inside it must not close that detail.
      if (state.routes[0]?.key === key) {
        return state
      }
      return stack.getStateForRouteFocus(state, key)
    },
    getStateForAction(state, action, configOptions) {
      if (action.type !== 'SHOW_DETAIL') {
        const next = stack.getStateForAction(state, action, configOptions)
        if (next === null) {
          return null
        }
        // A reset can leave the sidebar out. Rehydrated here, it keeps the sidebar it had.
        if (next.stale !== false) {
          return withSidebar(stack.getRehydratedState(next, configOptions), configOptions, state.routes[0])
        }
        // Navigating to the sidebar's own route by its id moves it to the top, also past another route of its name. The routes then start from it.
        // A reset puts the routes in the order it names instead.
        const moved = next.routes.findIndex((route) => route.key === state.routes[0]?.key)
        if (action.type !== 'RESET' && moved > 0) {
          const routes = next.routes.slice(moved)
          return { ...next, index: routes.length - 1, routes: routes }
        }
        return withSidebar(next, configOptions, state.routes[0])
      }
      const sidebar = state.routes[0]
      if (sidebar === undefined) {
        return null
      }
      const kept = [sidebar]
      // A screen open for the same id stays open, as with `push` and `navigate`, and the other screens opened from the sidebar close.
      const getId = configOptions.routeGetIdList[action.payload.name]
      const id = getId?.({ params: action.payload.params })
      if (getId !== undefined && id !== undefined) {
        const open = state.routes.slice(1).find((route) => route.name === action.payload.name && getId({ params: route.params }) === id)
        if (open !== undefined) {
          kept.push(open)
        }
      }
      const opened = { ...state, index: kept.length - 1, routes: kept }
      return stack.getStateForAction(opened, StackActions.push(action.payload.name, action.payload.params), configOptions)
    },
  }
}
