export const interactionActions = ['text-input', 'scroll', 'list-rebind'] as const
export type InteractionAction = typeof interactionActions[number]
export type DriveInteraction = (action: InteractionAction) => Promise<void>
