import { Clock } from './Clock.nitro'
import { Counter } from './Counter.nitro'
import { Slider, SliderComponent } from './Slider.nitro'

export { lookups } from './nitroModules.cjs'

export const readClock = () => Clock
export const readCounter = () => Counter
export const readSlider = () => Slider
export const readSliderComponent = () => SliderComponent
