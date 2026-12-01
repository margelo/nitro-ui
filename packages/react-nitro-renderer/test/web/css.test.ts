import { describe, expect, test } from 'bun:test'
import { backgroundGradientCss, borderRadiusCss, colorToCss, cssColor, gradientCss, textCss, typographyCss, viewCss, writeLayoutCss, writeStyleCss, writeTypographyCss, type CSS } from '../../src/web/css'
import type { LayoutStyleProps } from '../../src/types/LayoutStyleProps'
import { styleSheetText } from '../../src/web/styleSheet'

function layout(props: LayoutStyleProps): CSS {
  const css: CSS = {}
  writeLayoutCss(props, css)
  return css
}

describe('layout props', () => {
  test('flex follows the native expansion, not the CSS shorthand', () => {
    expect(layout({ flex: 1 })).toEqual({ flexGrow: 1, flexShrink: 0, flexBasis: 0 })
    expect(layout({ flex: 2 })).toEqual({ flexGrow: 2, flexShrink: 0, flexBasis: 0 })
    expect(layout({ flex: -1 })).toEqual({ flexGrow: 0, flexShrink: 1, flexBasis: 'auto' })
    expect(layout({ flex: 0 })).toEqual({ flexGrow: 0, flexShrink: 0, flexBasis: 'auto' })
  })

  test('explicit grow and shrink override the flex expansion', () => {
    expect(layout({ flex: 1, flexShrink: 1 })).toEqual({ flexGrow: 1, flexShrink: 1, flexBasis: 0 })
    expect(layout({ flexGrow: 3 })).toEqual({ flexGrow: 3, flexShrink: 0, flexBasis: 'auto' })
  })

  test('edges take precedence over axes, and axes over all', () => {
    expect(layout({ padding: 1, paddingHorizontal: 2, paddingLeft: 3 }).padding).toBe('1px 2px 1px 3px')
    expect(layout({ margin: 1, marginVertical: 'auto', marginRight: 4 }).margin).toBe('auto 4px auto 1px')
    expect(layout({ marginTop: 5 }).margin).toBe('5px 0px 0px 0px')
  })

  test('offsets are dropped for static views', () => {
    expect(layout({ position: 'static', top: 10, left: 4 })).toEqual({ position: 'static' })
    expect(layout({ position: 'absolute', top: 10, right: 0 })).toEqual({ position: 'absolute', top: 10, right: 0 })
  })

  test('axis gaps win over the shared gap unless they are NaN', () => {
    expect(layout({ gap: 4, rowGap: 8 })).toEqual({ rowGap: 8, columnGap: 4 })
    expect(layout({ gap: 4, columnGap: Number.NaN })).toEqual({ rowGap: 4, columnGap: 4 })
  })

  test('percentages pass through for sizes, offsets, spacing and gaps, and invalid ones throw like native', () => {
    expect(layout({ position: 'absolute', width: '50%', maxHeight: '25%', top: '10%' })).toEqual({ position: 'absolute', width: '50%', maxHeight: '25%', top: '10%' })
    expect(layout({ padding: '5%', paddingLeft: 3 }).padding).toBe('5% 5% 5% 3px')
    expect(layout({ margin: '2%', marginTop: 'auto' }).margin).toBe('auto 2% 2% 2%')
    expect(layout({ gap: '10%', columnGap: 4 })).toEqual({ rowGap: '10%', columnGap: 4 })
    for (const invalid of JSON.parse('["abc%", "%", " %", "Infinity%"]')) {
      expect(() => layout({ width: invalid })).toThrow(`Invalid layout percentage: ${invalid}`)
    }
    expect(layout({ width: JSON.parse('"1e1%"') })).toEqual({ width: '10%' })
  })

  test('hidden overflow clips without creating a scroll container, and scroll does not clip', () => {
    expect(layout({ overflow: 'hidden' })).toEqual({ overflow: 'clip' })
    expect(layout({ overflow: 'scroll' })).toEqual({})
    expect(layout({ overflow: 'visible' })).toEqual({})
  })

  test('sizes, aspect ratio, alignment and borders pass through', () => {
    expect(layout({ width: 10, height: 20, minWidth: 1, maxWidth: 2, minHeight: 3, maxHeight: 4, aspectRatio: 1.5, borderWidth: 2 }))
      .toEqual({ width: 10, height: 20, minWidth: 1, maxWidth: 2, minHeight: 3, maxHeight: 4, aspectRatio: 1.5, borderWidth: 2 })
    expect(layout({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', alignItems: 'baseline', alignSelf: 'center' }))
      .toEqual({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', alignItems: 'baseline', alignSelf: 'center' })
  })
})

describe('style props', () => {
  test('converts colors to CSS and rejects invalid ones', () => {
    expect(colorToCss(0xff0000ff)).toBe('#ff0000')
    expect(colorToCss(0x00ff0080)).toBe('#00ff0080')
    expect(cssColor('rgba(255, 0, 0, 0.5)')).toBe('#ff000080')
    expect(cssColor('hsl(120, 100%, 50%)')).toBe('#00ff00')
    expect(() => cssColor('nope')).toThrow('Invalid color "nope".')
  })

  test('rounds only the masked corners', () => {
    expect(borderRadiusCss(8, undefined)).toBe(8)
    expect(borderRadiusCss(8, ['topLeft', 'bottomRight'])).toBe('8px 0px 8px 0px')
    expect(borderRadiusCss(8, [])).toBe('0px 0px 0px 0px')
  })

  test('maps transforms to independent translate and scale properties', () => {
    const css: CSS = {}
    writeStyleCss({ translateX: 3, translateY: -2, scale: 2, scaleY: 0.5, rotate: -30 }, css)
    expect(css).toEqual({ translate: '3px -2px', scale: '2 0.5 2', rotate: '-30deg' })
    expect(() => writeStyleCss({ rotate: Number.NaN }, {})).toThrow('Invalid rotation NaN: expected a finite number.')
    expect(() => writeStyleCss({ translateY: Infinity }, {})).toThrow('Invalid translation (0, Infinity, 0): expected finite numbers.')
    expect(() => writeStyleCss({ scaleX: Number.NaN }, {})).toThrow('Invalid scale (NaN, 1, 1): expected finite numbers.')
  })

  test('maps shadows and drop shadows', () => {
    const css: CSS = {}
    writeStyleCss({
      boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 12, color: '#00000040' }, { offsetX: 1, offsetY: 1, spreadDistance: 2, inset: true, color: 'red' }],
      filter: [{ dropShadow: { offsetX: 3, offsetY: 5, standardDeviation: 3, color: '#7360ffbb' } }],
    }, css)
    expect(css.boxShadow).toBe('0px 4px 12px 0px #00000040, inset 1px 1px 0px 2px #ff0000')
    expect(css.filter).toBe('drop-shadow(3px 5px 6px #7360ffbb)')
  })

  test('uses CSS gradients for axis-aligned gradients in the view unit square', () => {
    expect(gradientCss({ colors: [0xff0000ff, 0x0000ffff] })).toBe('linear-gradient(to bottom, #ff0000 0%, #0000ff 100%)')
    expect(gradientCss({ colors: [0xff0000ff, 0x0000ffff], start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } }))
      .toBe('linear-gradient(to right, #ff0000 0%, #0000ff 100%)')
    expect(gradientCss({ colors: [0xff0000ff, 0x0000ffff], start: { x: 0.5, y: 0.75 }, end: { x: 0.5, y: 0.25 }, locations: [0, 1] }))
      .toBe('linear-gradient(to top, #ff0000 25%, #0000ff 75%)')
  })

  test('stretches an SVG gradient for diagonal endpoints, like Core Animation', () => {
    const css = gradientCss({ colors: [0xff000080, 0x0000ffff], start: { x: 0, y: 0 }, end: { x: 1, y: 1 } })
    const svg = decodeURIComponent(css.slice('url("data:image/svg+xml,'.length, -2))
    expect(svg).toContain('preserveAspectRatio="none"')
    expect(svg).toContain('x1="0" y1="0" x2="1" y2="1"')
    expect(svg).toContain('stop-color="#ff0000" stop-opacity="0.5019607843137255"')
  })

  test('validates gradients like native views', () => {
    expect(() => backgroundGradientCss({ type: 'linear-gradient', colors: ['red'] })).toThrow()
    expect(() => backgroundGradientCss({ type: 'linear-gradient', colors: ['red', 'blue'], locations: [0.6, 0.4] })).toThrow()
  })

  test('maps typography and line limits', () => {
    const tail: CSS = {}
    writeTypographyCss({ color: 'blue', fontSize: 20, fontWeight: 'semibold', lineHeight: 24, textAlign: 'center', numberOfLines: 2 }, tail)
    expect(tail).toEqual({
      color: '#0000ff', fontSize: 20, fontWeight: 600, lineHeight: '24px', textAlign: 'center',
      '--rn-text-overflow': 'hidden', '--rn-text-display': '-webkit-box', '--rn-text-clamp': '2',
    })
    const clip: CSS = {}
    writeTypographyCss({ numberOfLines: 1, ellipsizeMode: 'clip', font: 'nitro_font_x' }, clip)
    expect(clip).toEqual({ fontFamily: '"nitro_font_x"', fontSynthesis: 'none', '--rn-ellipsize': 'clip', '--rn-text-overflow': 'hidden', '--rn-text-max-height': '1lh' })
  })

  test('line limits never write the layout properties they depend on', () => {
    const css = viewCss({ overflow: 'hidden', maxHeight: 100 }, undefined)
    const limited: CSS = { ...css }
    writeTypographyCss({ numberOfLines: 3 }, limited)
    expect(limited.overflow).toBe(css.overflow)
    expect(limited.maxHeight).toBe(100)
    expect(limited.display).toBeUndefined()
    expect(styleSheetText).toContain('-webkit-line-clamp:var(--rn-text-clamp,none)')
    expect(styleSheetText).toContain('max-height:min(var(--rn-max-height,1000000px),var(--rn-text-max-height,1000000px))')
    const text = textCss(css, typographyCss({ numberOfLines: 2, ellipsizeMode: 'clip' }))
    expect(text.maxHeight).toBeUndefined()
    expect(text['--rn-max-height']).toBe('100px')
    expect(text['--rn-text-max-height']).toBe('2lh')
    expect(textCss(viewCss({ maxHeight: 40 }, undefined), undefined)['--rn-max-height']).toBe('40px')
  })
})

describe('style caching', () => {
  test('returns the same CSS object for the same layout and style objects', () => {
    const layoutProps: LayoutStyleProps = { flex: 1 }
    const style = { opacity: 0.5 }
    const first = viewCss(layoutProps, style)
    expect(viewCss(layoutProps, style)).toBe(first)
    expect(viewCss({ flex: 1 }, style)).not.toBe(first)
    expect(viewCss(undefined, undefined)).toBe(viewCss(undefined, undefined))
  })
})

describe('style sheet', () => {
  test('only text with gestures opts back into touches, and an ancestor without interaction still wins', () => {
    const gestureRule = /\.rn-gesture\{[^}]*\}/.exec(styleSheetText)?.[0] ?? ''
    expect(gestureRule).not.toContain('pointer-events')
    expect(styleSheetText).toContain('.rn-text.rn-gesture{pointer-events:inherit}')
    expect(styleSheetText).not.toContain('pointer-events:auto')
  })
})

describe('image tint and scroll indicators', () => {
  test('a tint paints nothing until an image is shown', () => {
    expect(styleSheetText).toContain('mask:var(--rn-image,linear-gradient(#0000,#0000))')
  })

  test('each scroll indicator hides on its own axis where browsers allow it', () => {
    expect(styleSheetText).toContain('.rn-hide-scrollbar-y::-webkit-scrollbar:vertical{width:0}')
    expect(styleSheetText).toContain('.rn-hide-scrollbar-x::-webkit-scrollbar:horizontal{height:0}')
    expect(styleSheetText).toContain('@supports not selector(::-webkit-scrollbar){.rn-hide-scrollbar-y,.rn-hide-scrollbar-x{scrollbar-width:none}}')
  })
})
