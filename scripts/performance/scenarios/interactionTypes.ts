export type InteractionAction = 'text-input' | 'scroll'
export type DriveInteraction = (action: InteractionAction) => Promise<void>
