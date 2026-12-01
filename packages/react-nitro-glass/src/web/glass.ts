import { processColor, registerView, viewPropsSetters } from 'react-nitro-renderer'
import { ContainerView } from 'react-nitro-renderer/web'
import type { LiquidGlassContainerViewProps } from '../LiquidGlassContainerView'
import type { LiquidGlassViewProps } from '../LiquidGlassView'
import type { LiquidGlassColorScheme } from '../specs/LiquidGlassColorScheme'
import type { LiquidGlassEffect } from '../specs/LiquidGlassEffect'
import type { NativeLiquidGlassContainerView as ContainerSpec } from '../specs/NativeLiquidGlassContainerView.nitro'
import type { NativeLiquidGlassView as GlassSpec } from '../specs/NativeLiquidGlassView.nitro'

function rgba(color: number, alpha: number): string {
  const red = (color >>> 24) & 0xff
  const green = (color >>> 16) & 0xff
  const blue = (color >>> 8) & 0xff
  const ownAlpha = (color & 0xff) / 255
  return `rgba(${red}, ${green}, ${blue}, ${Math.min(1, ownAlpha * alpha)})`
}

/** Approximates Liquid Glass with a translucent, blurred backdrop. */
export class WebLiquidGlassView extends ContainerView implements GlassSpec {
  #effect: LiquidGlassEffect = 'regular'
  #interactive = false
  #tintColor: number | undefined
  #colorScheme: LiquidGlassColorScheme = 'system'
  #animated = true
  #animationDuration: number | undefined

  get effect(): LiquidGlassEffect {
    return this.#effect
  }

  set effect(value: LiquidGlassEffect) {
    this.#effect = value
    this.#apply()
  }

  get interactive(): boolean {
    return this.#interactive
  }

  set interactive(value: boolean) {
    this.#interactive = value
    this.element.classList.toggle('rn-glass-interactive', value)
  }

  get tintColor(): number | undefined {
    return this.#tintColor
  }

  set tintColor(value: number | undefined) {
    this.#tintColor = value
    this.#apply()
  }

  get colorScheme(): LiquidGlassColorScheme {
    return this.#colorScheme
  }

  set colorScheme(value: LiquidGlassColorScheme) {
    this.#colorScheme = value
    this.#apply()
  }

  get animated(): boolean {
    return this.#animated
  }

  set animated(value: boolean) {
    this.#animated = value
    this.#apply()
  }

  get animationDuration(): number | undefined {
    return this.#animationDuration
  }

  set animationDuration(value: number | undefined) {
    this.#animationDuration = value
    this.#apply()
  }

  #apply(): void {
    const style = this.element.style
    const seconds = this.#animated ? this.#animationDuration ?? 0.25 : 0
    style.transition = seconds > 0 ? `backdrop-filter ${seconds}s ease, background-color ${seconds}s ease` : ''
    if (this.#effect === 'none') {
      style.setProperty('backdrop-filter', '')
      style.setProperty('-webkit-backdrop-filter', '')
      style.backgroundColor = ''
      style.boxShadow = ''
      return
    }
    const blur = this.#effect === 'clear' ? 'blur(6px) saturate(140%)' : 'blur(20px) saturate(180%)'
    style.setProperty('backdrop-filter', blur)
    style.setProperty('-webkit-backdrop-filter', blur)
    const alpha = this.#effect === 'clear' ? 0.15 : 0.55
    const light = rgba(this.#tintColor ?? 0xffffffff, this.#tintColor === undefined ? alpha : 0.45)
    const dark = rgba(this.#tintColor ?? 0x1c1c1eff, this.#tintColor === undefined ? alpha : 0.45)
    const lightEdge = 'inset 0 0.5px 0 rgba(255,255,255,0.8), 0 0.5px 2px rgba(0,0,0,0.1)'
    const darkEdge = 'inset 0 0.5px 0 rgba(255,255,255,0.25)'
    style.colorScheme = this.#colorScheme === 'system' ? '' : this.#colorScheme
    style.backgroundColor = `light-dark(${light}, ${dark})`
    style.boxShadow = this.#colorScheme === 'dark' ? darkEdge : lightEdge
  }

  protected override didAdopt(): void {
    super.didAdopt()
    this.#apply()
  }
}

export class WebLiquidGlassContainerView extends ContainerView implements ContainerSpec {
  spacing = 0
}

export const LiquidGlassView = registerView('LiquidGlassView', () => new WebLiquidGlassView(), {
  ...viewPropsSetters,
  interactive: (view, interactive) => { view.interactive = interactive ?? false },
  effect: (view, effect) => { view.effect = effect ?? 'regular' },
  animated: (view, animated) => { view.animated = animated ?? true },
  animationDuration: (view, duration) => { view.animationDuration = duration === undefined ? undefined : duration / 1000 },
  tintColor: (view, tintColor) => { view.tintColor = tintColor === undefined ? undefined : processColor(tintColor) },
  colorScheme: (view, colorScheme) => { view.colorScheme = colorScheme ?? 'system' },
})

export const LiquidGlassContainerView = registerView('LiquidGlassContainerView', () => new WebLiquidGlassContainerView(), {
  ...viewPropsSetters,
  spacing: (view, spacing) => { view.spacing = spacing ?? 0 },
})

export type { LiquidGlassContainerViewProps, LiquidGlassViewProps }
