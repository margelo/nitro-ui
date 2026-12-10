export type PhotoAction = 'images' | 'hardware-images'
export type InteractionAction = 'text-input' | 'self-sizing-input' | 'scroll' | PhotoAction | 'shared-element-transition'
export type DriveInteraction = (action: InteractionAction) => Promise<void>
/** Asks the host to compare the photos the native driver found in graphics memory with this count. */
export type VerifyPhotos = (action: PhotoAction, hardwareBitmaps: number) => Promise<void>
