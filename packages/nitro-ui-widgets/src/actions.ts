/** What a widget `Button` or `Toggle` does: the name of one of the widget's `actions`, and data for it. */
export interface WidgetAction {
  name: string
  payload: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Array.isArray(value) === false
}

/** Encodes an action into the string a control node carries to its App Intent. */
export function encodeAction(name: string, payload: unknown): string {
  const json = JSON.stringify({ name: name, payload: payload ?? null })
  if (json.length > 4_000) throw new Error(`The payload of the ${name} action is ${json.length} characters. App Intent parameters should stay small, so pass an id and look the rest up.`)
  return json
}

export function decodeAction(json: string): WidgetAction {
  const value: unknown = JSON.parse(json)
  if (isRecord(value) === false || typeof value.name !== 'string') throw new Error(`Widget action ${json} has no name.`)
  return { name: value.name, payload: value.payload ?? undefined }
}

/** An action that a widget performed, as the app receives it. */
export interface WidgetActionEvent {
  /** The widget's kind. */
  kind: string
  name: string
  /** The `payload` the control passed, decoded from JSON. */
  payload: unknown
  /** A toggle's new value. */
  value: boolean | undefined
  /** The action as the control encoded it. */
  encodedAction: string
}

export function decodeActionEvent(json: string): WidgetActionEvent | undefined {
  try {
    const value: unknown = JSON.parse(json)
    if (isRecord(value) === false || typeof value.kind !== 'string' || typeof value.action !== 'string') return undefined
    const action = decodeAction(value.action)
    let toggleValue: boolean | undefined
    if (typeof value.value === 'boolean') {
      toggleValue = value.value
    }
    return { kind: value.kind, name: action.name, payload: action.payload, value: toggleValue, encodedAction: value.action }
  } catch {
    return undefined
  }
}
