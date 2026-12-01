// react-devtools-inline ships without type declarations. These cover the frontend calls the dashboard makes.
declare module 'react-devtools-inline/frontend' {
  import type { ComponentType } from 'react'

  export interface Wall {
    listen(listener: (message: unknown) => void): () => void
    send(event: string, payload: unknown): void
  }

  export interface FrontendBridge {
    shutdown(): void
  }

  export interface FrontendStore {}

  export interface StoreConfig {
    supportsReloadAndProfile?: boolean
    supportsTimeline?: boolean
    supportsTraceUpdates?: boolean
    supportsNativeInspection?: boolean
    supportsClickToInspect?: boolean
  }

  /** A source location: function name, URL, line and column. */
  export type SourceLocation = [string, string, number, number]

  export interface DevToolsProps {
    browserTheme?: 'light' | 'dark'
    showTabBar?: boolean
    viewElementSourceFunction?: (source: SourceLocation) => void
    canViewElementSourceFunction?: () => boolean
  }

  export function createBridge(target: Window, wall: Wall): FrontendBridge
  export function createStore(bridge: FrontendBridge, config?: StoreConfig): FrontendStore
  export function initialize(target: Window, options: { bridge: FrontendBridge; store: FrontendStore }): ComponentType<DevToolsProps>
}
