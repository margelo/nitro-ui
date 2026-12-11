import type { WidgetColor } from './components'
import type { LocalizedString } from './defineWidget'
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

interface ControlBase {
  /** Identifies the control. Unique across the app's widgets and controls. */
  kind: string
  /** The name in the controls gallery, and the control's title until `state` says otherwise. */
  displayName: LocalizedString
  description?: LocalizedString
  /** The SF Symbol the control shows, until `state` says otherwise. */
  icon: string
  tint?: WidgetColor
  /**
   * Reads what the control shows, when Control Center, the Lock Screen or the Action button draws it,
   * for example from `Widgets.getData`. Keep it fast: it gets a few seconds.
   */
  state?(): ControlAppearance | Promise<ControlAppearance>
}

export interface ButtonControlDefinition extends ControlBase {
  type: 'button'
  /** Runs in the widget extension when the user taps the control. */
  perform(): void | Promise<void>
}

export interface ToggleControlDefinition extends ControlBase {
  type: 'toggle'
  /** Runs in the widget extension with the toggle's new value. Store it, so `state` returns it. */
  perform(isOn: boolean): void | Promise<void>
}

export type ControlDefinition = ButtonControlDefinition | ToggleControlDefinition

/** A control, as the widget extension serves it. */
export interface Control {
  kind: string
  state(): Promise<ControlState>
  perform(value: boolean | undefined): Promise<void>
}

/**
 * Declares a Control Center control for iOS 18 and later, in a `*.control.ts` file next to the
 * widgets. Users add it to Control Center, the Lock Screen or the Action button. `kind`,
 * `displayName`, `description`, `type`, `icon` and `tint` must be literals, since `nitro-ui prepare`
 * reads them without running the file.
 */
export function defineControl(definition: ControlDefinition): Control {
  return {
    kind: definition.kind,
    async state() {
      const appearance = (await definition.state?.()) ?? {}
      return { isOn: appearance.isOn, title: appearance.title, icon: appearance.icon, tint: appearance.tint, status: appearance.status }
    },
    async perform(value) {
      if (definition.type === 'toggle') await definition.perform(value ?? false)
      else await definition.perform()
    },
  }
}
