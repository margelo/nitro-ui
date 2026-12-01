import { createContext, useCallback, useContext, useState, type ReactElement, type ReactNode } from 'react'
import { ViewControllerContext, View, type SharedViewProps } from 'react-nitro-renderer'
import { ViewController } from 'react-nitro-renderer/web'

/** Shared elements registered by the screens of one navigator, by screen key and element ID. */
export class SharedElementRegistry {
  readonly #elements = new Map<string, Map<string, HTMLElement>>()

  register(screen: string, id: string, element: HTMLElement): () => void {
    let byId = this.#elements.get(screen)
    if (byId === undefined) {
      byId = new Map()
      this.#elements.set(screen, byId)
    }
    const map = byId
    map.set(id, element)
    return () => {
      if (map.get(id) === element) map.delete(id)
    }
  }

  find(screen: string, id: string): HTMLElement | undefined {
    return this.#elements.get(screen)?.get(id)
  }
}

interface ScreenScope {
  readonly key: string
  readonly registry: SharedElementRegistry
}

export const ScreenScopeContext = createContext<ScreenScope | undefined>(undefined)

/** A navigator screen: a view controller root that fills its navigator and hides while inactive. */
export function Screen({ screenKey, registry, active, children, onElement }: {
  screenKey: string
  registry: SharedElementRegistry
  active: boolean
  children: ReactNode
  onElement?: (key: string, element: HTMLElement | null) => void
}) {
  const [controller] = useState(() => new ViewController())
  const [scope] = useState(() => ({ key: screenKey, registry: registry }))
  const attach = useCallback((element: HTMLDivElement | null) => {
    if (element === null) return
    controller.view.adopt(element)
    onElement?.(screenKey, element)
    return () => onElement?.(screenKey, null)
  }, [controller, onElement, screenKey])
  return (
    <ViewControllerContext.Provider value={controller}>
      <ScreenScopeContext.Provider value={scope}>
        <div className="rn rn-root rn-screen" ref={attach} tabIndex={-1} style={active ? undefined : { display: 'none' }} aria-hidden={active ? undefined : true} inert={active === false}>
          {children}
        </div>
      </ScreenScopeContext.Provider>
    </ViewControllerContext.Provider>
  )
}

/** Props for a {@link SharedElement}. */
export interface SharedElementProps extends Omit<SharedViewProps, 'children'> {
  /** An identifier unique on this screen and shared with the corresponding view on the other screen. */
  id: string
  /** A single view to animate, such as an image. */
  children: ReactElement
}

/** Marks its child for a transition selected by `sharedElementId` in the stack options. */
export function SharedElement({ id, children, ...props }: SharedElementProps) {
  const scope = useContext(ScreenScopeContext)
  // Registering in the ref callback makes the element known before the navigator's layout effect runs.
  const register = useCallback((view: object | null) => {
    if (view === null || scope === undefined) return
    return scope.registry.register(scope.key, id, elementOf(view))
  }, [scope, id])
  return <View {...props} ref={register}>{children}</View>
}

function elementOf(view: object): HTMLElement {
  const element: unknown = Reflect.get(view, 'element')
  if (element instanceof HTMLElement) return element
  throw new TypeError('Expected a view rendered on the web.')
}
