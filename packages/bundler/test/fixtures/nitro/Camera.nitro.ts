export * from '#nitro/Camera'

export const maxZoom = 10

export function clampZoom(zoom: number): number {
  return Math.min(zoom, maxZoom)
}

const defaultZoom = 1
export { defaultZoom as minZoom }

export declare class Camera {
  name: string
}
