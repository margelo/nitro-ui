import { browser, Listeners } from 'nitro-ui-web'
import type { View, ViewController } from 'nitro-ui-renderer/hybrids'
import type { NavigationSplit, SplitBehavior, SplitDisplayMode } from '../src/specs/NavigationSplit.nitro'
import { addBackTarget, goBackFrom, scheduleBackSync } from './back'
import { placeScreen, WebNavigationScreen, WebScreenContainer } from './screen'
import { ScreenStackView } from './ScreenStackView'
import { WebSheet } from './Sheet'
import { slideTiming } from './styles'

/** The width from which the sidebar and a detail fit side by side, like Android's medium window width. */
const columnsMinWidth = 600
/** A phone in landscape is wide enough but shorter, and keeps one column. */
const columnsMinHeight = 480
const defaultSidebarWidth = 320
const defaultInspectorWidth = 320
const defaultMinimumDetailWidth = 320

const toggleIcon = '<svg width="22" height="18" viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1" y="1" width="20" height="16" rx="3"/><line x1="8" y1="1" x2="8" y2="17"/></svg>'

function sameScreens(left: readonly WebNavigationScreen[], right: readonly WebNavigationScreen[]) {
  return left.length === right.length && left.every((screen, index) => screen === right[index])
}

/**
 * Shows the sidebar, the screens opened from it, and the inspector as columns, like the Android split.
 * Where the first two don't fit, it shows the screens opened from the sidebar over it, with Back to it.
 */
export class WebNavigationSplit extends WebScreenContainer implements NavigationSplit {
  readonly #sidebar = new ScreenStackView()
  readonly #detail = new ScreenStackView()
  readonly #inspector = new ScreenStackView()
  readonly #toggle = document.createElement('button')
  readonly #popListeners = new Listeners<[number]>()
  readonly #collapsedListeners = new Listeners<[boolean]>()
  readonly #displayModeListeners = new Listeners<[SplitDisplayMode]>()
  readonly #inspectorHiddenListeners = new Listeners<[]>()
  // The first screen is shown in place of a detail and the second is the inspector. The rest are the routes, starting with the sidebar.
  #screens: WebNavigationScreen[] = []
  #sheet: WebSheet | undefined
  #isCollapsed = true
  #displayMode: SplitDisplayMode = 'sidebarBesideDetail'
  // What showSidebar and hideSidebar last asked for, until the navigator next sets the mode it prefers.
  #sidebarShown: boolean | undefined
  #updateScheduled = false
  readonly #shownColumns = new Map<ScreenStackView, boolean>()
  #prefersCollapsed = false
  #preferredDisplayMode: SplitDisplayMode = 'automatic'
  #preferredSplitBehavior: SplitBehavior = 'automatic'
  #showsSidebarToggle = true
  #preferredSidebarWidth: number | undefined
  #minimumSidebarWidth: number | undefined
  #maximumSidebarWidth: number | undefined
  #inspectorVisible = false
  #preferredInspectorWidth: number | undefined
  #minimumDetailWidth: number | undefined

  constructor() {
    super()
    for (const column of [this.#sidebar, this.#detail, this.#inspector]) {
      column.element.style.right = 'auto'
      this.element.append(column.element)
    }
    this.#sidebar.showsBack = false
    this.#inspector.showsBack = false
    this.#inspector.element.style.boxShadow = '-0.5px 0 0 rgb(128 128 128 / 0.3)'
    this.#detail.onBack = () => this.#popListeners.emit(1)
    this.#toggle.className = 'nitro-nav-button'
    this.#toggle.innerHTML = toggleIcon
    this.#toggle.setAttribute('aria-label', 'Toggle sidebar')
    this.#toggle.addEventListener('click', () => {
      if (this.#displayMode === 'detailOnly') {
        this.showSidebar()
      } else {
        this.hideSidebar()
      }
    })
    // Like a sidebar over the detail on iOS, a tap beside it hides it.
    this.#detail.element.addEventListener('pointerdown', () => {
      if (this.#isCollapsed === false && this.#displayMode === 'sidebarOverDetail') this.hideSidebar()
    }, { capture: true })
    addBackTarget(this)
  }

  /** The screens opened from the sidebar, which Back closes from the top. */
  get #details() {
    return this.#screens.slice(3)
  }

  canGoBack() {
    // Beside the sidebar, the first detail is the column's root and has no Back.
    return this.#sheet !== undefined || this.#details.length > (this.#isCollapsed ? 0 : 1)
  }

  goBack() {
    if (this.#sheet !== undefined) {
      this.#closeInspector()
      return
    }
    goBackFrom(this.#details.at(-1), () => this.#popListeners.emit(1))
  }

  get isCollapsed() {
    return this.#isCollapsed
  }

  get displayMode() {
    return this.#displayMode
  }

  get prefersCollapsed() {
    return this.#prefersCollapsed
  }

  set prefersCollapsed(value: boolean) {
    this.#prefersCollapsed = value
    this.#scheduleUpdate()
  }

  get preferredDisplayMode() {
    return this.#preferredDisplayMode
  }

  set preferredDisplayMode(value: SplitDisplayMode) {
    this.#preferredDisplayMode = value
    this.#sidebarShown = undefined
    this.#scheduleUpdate()
  }

  get preferredSplitBehavior() {
    return this.#preferredSplitBehavior
  }

  set preferredSplitBehavior(value: SplitBehavior) {
    this.#preferredSplitBehavior = value
    this.#scheduleUpdate()
  }

  get showsSidebarToggle() {
    return this.#showsSidebarToggle
  }

  set showsSidebarToggle(value: boolean) {
    this.#showsSidebarToggle = value
    this.#scheduleUpdate()
  }

  get preferredSidebarWidth() {
    return this.#preferredSidebarWidth
  }

  set preferredSidebarWidth(value: number | undefined) {
    this.#preferredSidebarWidth = value
    this.#scheduleUpdate()
  }

  get minimumSidebarWidth() {
    return this.#minimumSidebarWidth
  }

  set minimumSidebarWidth(value: number | undefined) {
    this.#minimumSidebarWidth = value
    this.#scheduleUpdate()
  }

  get maximumSidebarWidth() {
    return this.#maximumSidebarWidth
  }

  set maximumSidebarWidth(value: number | undefined) {
    this.#maximumSidebarWidth = value
    this.#scheduleUpdate()
  }

  get inspectorVisible() {
    return this.#inspectorVisible
  }

  set inspectorVisible(value: boolean) {
    this.#inspectorVisible = value
    this.#scheduleUpdate()
  }

  get preferredInspectorWidth() {
    return this.#preferredInspectorWidth
  }

  set preferredInspectorWidth(value: number | undefined) {
    this.#preferredInspectorWidth = value
    this.#scheduleUpdate()
  }

  get minimumDetailWidth() {
    return this.#minimumDetailWidth
  }

  set minimumDetailWidth(value: number | undefined) {
    this.#minimumDetailWidth = value
    this.#scheduleUpdate()
  }

  attachTo(_parent: ViewController) {
    this.#update(false)
  }

  removeFromParent() {
    // A change still waiting is made first, so the columns hold what React has when it attaches the split again.
    this.#update(false)
  }

  showSidebar() {
    if (this.#isCollapsed) return
    this.#sidebarShown = true
    this.#scheduleUpdate()
  }

  hideSidebar() {
    if (this.#isCollapsed) return
    this.#sidebarShown = false
    this.#scheduleUpdate()
  }

  // The columns keep a screen until React removes it, so Back leaves nothing to put back.
  restoreScreens() {}

  addOnPopListener(listener: (count: number) => void) {
    return this.#popListeners.add(listener)
  }

  addOnCollapsedChangedListener(listener: (isCollapsed: boolean) => void) {
    return this.#collapsedListeners.add(listener)
  }

  addOnDisplayModeChangedListener(listener: (displayMode: SplitDisplayMode) => void) {
    return this.#displayModeListeners.add(listener)
  }

  addOnInspectorHiddenListener(listener: () => void) {
    return this.#inspectorHiddenListeners.add(listener)
  }

  override appendChild(child: View) {
    this.#screens = placeScreen(this.#screens, this.adoptScreen(child), undefined)
    this.#scheduleUpdate()
  }

  override insertBefore(child: View, beforeChild: View) {
    const before = this.acceptChild(beforeChild)
    if ((before instanceof WebNavigationScreen) === false) throw new Error('A navigation container only accepts navigation screens.')
    this.#screens = placeScreen(this.#screens, this.adoptScreen(child), before)
    this.#scheduleUpdate()
  }

  override removeChild(child: View) {
    const screen = this.acceptChild(child)
    if ((screen instanceof WebNavigationScreen) === false || this.releaseScreen(screen) === false) return
    this.#screens = this.#screens.filter((other) => other !== screen)
    this.#scheduleUpdate()
  }

  screenChanged(_screen: WebNavigationScreen) {
    for (const column of [this.#sidebar, this.#detail, this.#inspector]) column.refresh()
    this.#sheet?.refresh()
  }

  protected override frameChanged() {
    this.#update(false)
  }

  // One commit can remove a detail and add another, and the split only changes for what is left after it.
  #scheduleUpdate() {
    if (this.element.isConnected === false) {
      this.#update(false)
      return
    }
    if (this.#updateScheduled) return
    this.#updateScheduled = true
    browser.queueMicrotask(() => {
      this.#updateScheduled = false
      this.#update(true)
    })
  }

  // React shows the inspector until it hears that it closed, in a task of its own.
  #closeInspector() {
    this.#inspectorVisible = false
    this.#scheduleUpdate()
    browser.queueMicrotask(() => this.#inspectorHiddenListeners.emit())
  }

  #update(animated: boolean) {
    const { width, height } = this.frame
    const collapsed = this.#prefersCollapsed || width < columnsMinWidth || height < columnsMinHeight
    const minimum = this.#minimumSidebarWidth ?? 0
    const maximum = Math.min(this.#maximumSidebarWidth ?? Number.POSITIVE_INFINITY, width)
    const sidebarWidth = Math.max(minimum, Math.min(this.#preferredSidebarWidth ?? defaultSidebarWidth, maximum))
    const inspectorWidth = this.#preferredInspectorWidth ?? defaultInspectorWidth
    const detailWidth = this.#minimumDetailWidth ?? defaultMinimumDetailWidth
    const changed = collapsed !== this.#isCollapsed
    this.#isCollapsed = collapsed
    const inspectorFits = collapsed === false && width - inspectorWidth >= detailWidth
    const sidebarFits = width - inspectorWidth - sidebarWidth >= detailWidth

    const placeholder = this.#screens[0]
    const panel = this.#screens[1]
    const routes = this.#screens.slice(2)
    const sidebarRoute = routes[0]
    const details = routes.slice(1)
    const showsInspector = this.#inspectorVisible && panel !== undefined
    const inspectorColumn = showsInspector && inspectorFits
    const wantsSidebar = this.#sidebarShown ?? this.#preferredDisplayMode !== 'detailOnly'
    // A sidebar that would leave the detail less than its least width beside the inspector steps aside for it.
    const hidesSidebar = wantsSidebar === false || (inspectorColumn && sidebarFits === false)
    let mode: SplitDisplayMode = 'sidebarBesideDetail'
    if (hidesSidebar) {
      mode = 'detailOnly'
    } else if (this.#preferredDisplayMode === 'sidebarOverDetail' || this.#preferredSplitBehavior === 'overlay') {
      mode = 'sidebarOverDetail'
    }

    let shownDetails = details
    // The screen shown in place of a detail only shows beside the sidebar.
    if (details.length === 0 && collapsed === false && placeholder !== undefined) shownDetails = [placeholder]
    const wanted: [ScreenStackView, WebNavigationScreen[]][] = [
      [this.#sidebar, sidebarRoute === undefined ? [] : [sidebarRoute]],
      [this.#detail, shownDetails],
      [this.#inspector, inspectorColumn && panel !== undefined ? [panel] : []],
    ]
    // A screen element has one parent, so each column lets go of the screens another one takes before any takes them.
    for (const [column, list] of wanted) {
      const elsewhere = wanted.filter(([other]) => other !== column).flatMap(([, taken]) => taken)
      column.setScreens(column.screens.filter((screen) => list.includes(screen) || elsewhere.includes(screen) === false), false)
    }
    this.#updateSheet(showsInspector && inspectorFits === false ? panel : undefined)
    for (const [column, list] of wanted) {
      if (sameScreens(column.screens, list) === false) column.setScreens(list, animated && changed === false)
    }

    const topInset = this.safeAreaInsets.top
    const showsDetail = collapsed === false || details.length > 0
    const showsSidebar = collapsed ? details.length === 0 : mode !== 'detailOnly'
    // In one column the screens opened from the sidebar cover it, with Back to it.
    this.#detail.rootBackTitle = collapsed ? (sidebarRoute?.title ?? '') : undefined
    const inspectorShownWidth = inspectorColumn ? inspectorWidth : 0
    let detailX = 0
    if (collapsed === false && mode === 'sidebarBesideDetail') detailX = sidebarWidth
    const sidebarColumnWidth = collapsed ? width : sidebarWidth
    this.#place(this.#sidebar, 0, sidebarColumnWidth, height, topInset)
    this.#place(this.#detail, detailX, width - detailX - inspectorShownWidth, height, topInset)
    this.#place(this.#inspector, width - inspectorShownWidth, inspectorShownWidth, height, topInset)
    const sidebarElement = this.#sidebar.element
    sidebarElement.classList.toggle('nitro-split-separator', collapsed === false && mode === 'sidebarBesideDetail')
    sidebarElement.classList.toggle('nitro-split-overlay', collapsed === false && mode === 'sidebarOverDetail')
    this.#show(this.#sidebar, showsSidebar, collapsed && changed === false && animated, collapsed)
    this.#show(this.#detail, showsDetail, collapsed && changed === false && animated, false)
    this.#inspector.element.hidden = inspectorColumn === false

    if (this.#showsSidebarToggle && collapsed === false) {
      if (showsSidebar) {
        this.#detail.setAccessory(undefined)
        this.#sidebar.setAccessory(this.#toggle)
      } else {
        this.#sidebar.setAccessory(undefined)
        this.#detail.setAccessory(this.#toggle)
      }
    } else {
      this.#sidebar.setAccessory(undefined)
      this.#detail.setAccessory(undefined)
    }

    scheduleBackSync()
    if (changed) this.#collapsedListeners.emit(collapsed)
    if (collapsed || mode === this.#displayMode) return
    this.#displayMode = mode
    this.#displayModeListeners.emit(mode)
  }

  #place(column: ScreenStackView, x: number, width: number, height: number, topInset: number) {
    column.element.style.left = `${x}px`
    column.element.style.width = `${width}px`
    column.setBounds(width, height, topInset)
  }

  // In one column, going between the sidebar and the screens opened from it slides like a push.
  #show(column: ScreenStackView, shown: boolean, animated: boolean, isUnder: boolean) {
    if (this.#shownColumns.get(column) === shown) return
    this.#shownColumns.set(column, shown)
    const element = column.element
    if (shown) element.hidden = false
    if (animated === false || element.isConnected === false) {
      element.hidden = shown === false
      return
    }
    let keyframes: Keyframe[]
    if (isUnder) {
      keyframes = [{ transform: 'translateX(-30%)' }, { transform: 'none' }]
    } else {
      keyframes = [{ transform: 'translateX(100%)' }, { transform: 'none' }]
    }
    if (shown === false) keyframes.reverse()
    const animation = element.animate(keyframes, slideTiming)
    if (shown) return
    const hide = () => {
      if (this.#shownColumns.get(column) === false) element.hidden = true
    }
    animation.finished.then(hide, hide)
  }

  #updateSheet(panel: WebNavigationScreen | undefined) {
    if (this.#sheet !== undefined && this.#sheet.screen !== panel) {
      void this.#sheet.close(true)
      this.#sheet = undefined
    }
    if (panel === undefined || this.#sheet !== undefined) return
    const host = this.element.closest('.nitro-window') ?? this.element
    if ((host instanceof HTMLElement) === false) return
    const sheet = new WebSheet(panel, this)
    sheet.onDismiss = () => this.#closeInspector()
    sheet.open(host, this.element.isConnected)
    this.#sheet = sheet
  }
}
