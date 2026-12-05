export type InteractionAction = 'text-input' | 'scroll' | 'images'
export type DriveInteraction = (action: InteractionAction) => Promise<void>
