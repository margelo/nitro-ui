import { serializeSwiftUIColor } from 'nitro-ui-swiftui'
import type { WidgetColor } from './components'
import { resolveConfiguration, type LocalizedString, type WidgetConfiguration, type WidgetParameter } from './defineWidget'
import type { ControlState } from './specs/Controls.nitro'

/** What a control shows right now. Fields you leave out keep the values the control declared. */
export interface ControlAppearance {
  /** A toggle's value. */
  isOn?: boolean
  title?: string
  /** An SF Symbol name. */
  icon?: string
  tint?: WidgetColor
  /** A toggle's status text, such as "25 min left". Defaults to On and Off. */
  status?: string
}

/** Context passed to configurable Control Center controls. */
export interface ControlRenderContext<P extends ReadonlyArray<WidgetParameter> = []> {
  configuration: WidgetConfiguration<P>
}

interface ControlBase<P extends ReadonlyArray<WidgetParameter>> {
  /** Identifies the control. Unique across the app's widgets and controls. */
  kind: string
  /** The name in the controls gallery, and the control's title until `state` says otherwise. */
  displayName: LocalizedString
  description?: LocalizedString
  /** The SF Symbol the control shows, until `state` says otherwise. */
  icon: string
  tint?: WidgetColor
  /** Settings the user edits when adding or long-pressing this control (iOS 18+). */
  parameters?: P
  /** Prompts the user to configure parameters immediately when adding the control (iOS 18+). */
  promptsForUserConfiguration?: boolean
  /** Enables iOS 18+ ControlPushHandler push token updates for this control. */
  push?: boolean
  /**
   * Reads what the control shows, when Control Center, the Lock Screen or the Action button draws it,
   * for example from `Widgets.getData`. Keep it fast: it gets a few seconds.
   */
  state?(context: ControlRenderContext<P>): ControlAppearance | Promise<ControlAppearance>
}

export interface ButtonControlDefinition<P extends ReadonlyArray<WidgetParameter> = []> extends ControlBase<P> {
  type: 'button'
  /** Runs in the widget extension when the user taps the control. */
  perform(context: ControlRenderContext<P>): void | Promise<void>
}

export interface ToggleControlDefinition<P extends ReadonlyArray<WidgetParameter> = []> extends ControlBase<P> {
  type: 'toggle'
  /** Runs in the widget extension with the toggle's new value. Store it, so `state` returns it. */
  perform(isOn: boolean, context: ControlRenderContext<P>): void | Promise<void>
}

export type ControlDefinition<P extends ReadonlyArray<WidgetParameter> = []> =
  | ButtonControlDefinition<P>
  | ToggleControlDefinition<P>

/** A control, as the widget extension serves it. */
export interface Control {
  kind: string
  displayName: LocalizedString
  type: 'button' | 'toggle'
  icon: string
  tint: WidgetColor | undefined
  parameters: ReadonlyArray<WidgetParameter>
  state(configuration: Record<string, string>): Promise<ControlState>
  perform(value: boolean | undefined, configuration: Record<string, string>): Promise<void>
}

/**
 * Declares a Control Center control for iOS 18 and later, in a `*.control.ts` file next to the
 * widgets. Users add it to Control Center, the Lock Screen or the Action button. `kind`,
 * `displayName`, `description`, `type`, `icon`, `tint`, `parameters`, `promptsForUserConfiguration`,
 * and `push` must be literals, since `nitro-ui prepare` reads them without running the file.
 */
export function defineControl<const P extends ReadonlyArray<WidgetParameter> = []>(definition: ControlDefinition<P>): Control {
  return {
    kind: definition.kind,
    displayName: definition.displayName,
    type: definition.type,
    icon: definition.icon,
    tint: definition.tint,
    parameters: definition.parameters ?? [],
    async state(rawConfiguration) {
      const context: ControlRenderContext<P> = {
        configuration: resolveConfiguration(definition.parameters, rawConfiguration),
      }
      const appearance = (await definition.state?.(context)) ?? {}
      return {
        isOn: appearance.isOn,
        title: appearance.title,
        icon: appearance.icon,
        tint: appearance.tint === undefined ? undefined : serializeSwiftUIColor(appearance.tint),
        status: appearance.status,
      }
    },
    async perform(value, rawConfiguration) {
      const context: ControlRenderContext<P> = {
        configuration: resolveConfiguration(definition.parameters, rawConfiguration),
      }
      if (definition.type === 'toggle') await definition.perform(value ?? false, context)
      else await definition.perform(context)
    },
  }
}
