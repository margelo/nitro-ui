import { Camera, clampZoom, maxZoom, minZoom } from './Camera.nitro'
import { Gauge, GaugeUnit } from './Gauge.nitro'

export { lookups } from './nitroModules.cjs'

export const readCamera = () => Camera
export const readGauge = () => Gauge
export const values = [GaugeUnit.Fahrenheit, maxZoom, minZoom, clampZoom(20)]
