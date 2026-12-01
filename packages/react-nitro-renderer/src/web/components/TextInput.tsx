import { useCallback, useContext, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import type { TextInputProps } from '../../components/TextInput/TextInputProps'
import { RootLayoutContext } from '../../contexts/RootLayoutContext'
import type { LayoutStyleProps } from '../../types/LayoutStyleProps'
import { viewCss } from '../css'
import { adoptElement } from '../hybrids/registry'
import { TextInput as TextInputHybrid } from '../hybrids/TextInput'
import type { WebView } from '../hybrids/WebView'
import { scrollContainerCss } from './ScrollView'
import { bindGestures, disabledAttribute, withLayoutDefaults, withoutPointerEvents } from './host'

const singleLineLayout: LayoutStyleProps = { height: 44, overflow: 'hidden' }
const multilineLayout: LayoutStyleProps = { height: 120, overflow: 'hidden' }

/**
 * An editable input rendered as an `<input>`, or a `<textarea>` when multiline.
 * Defaults to a height of 44 points, or 120 for multiline; layout props override it.
 * The ref exposes the native-compatible text input.
 */
export function TextInput(props: TextInputProps) {
  const { defaultValue, multiline = false, placeholder, onBeforeTextChange, onSelectionChanged, ref, layout, style, gestureRecognizers, isUserInteractionEnabled } = props
  const requestLayout = useContext(RootLayoutContext)
  if (requestLayout === undefined) {
    throw new Error('TextInput must be used inside a React Nitro root created by renderRoot().')
  }
  const observesSelection = onSelectionChanged !== undefined
  const inputRef = useRef<TextInputHybrid | null>(null)
  const initialText = useRef(defaultValue ?? '')
  const initialMultiline = useRef(multiline)
  const committedProps = useRef(props)

  if (multiline !== initialMultiline.current) {
    throw new Error('Changing TextInput.multiline requires a new React key.')
  }

  const attachInput = useCallback((element: HTMLInputElement | HTMLTextAreaElement | null) => {
    if (element === null) return
    const input = adoptElement(element, () => new TextInputHybrid(element instanceof HTMLTextAreaElement), (view: WebView) => view instanceof TextInputHybrid)
    inputRef.current = input
    const unbind = bindGestures(input, gestureRecognizers)
    const subscription = input.addOnTextChangedListener((change) => {
      committedProps.current.onTextChanged?.(change)
    })
    return () => {
      subscription.remove()
      unbind()
      inputRef.current = null
    }
  }, [gestureRecognizers])

  useLayoutEffect(() => {
    committedProps.current = props
  })

  useLayoutEffect(() => {
    const input = inputRef.current
    if (input === null) return
    input.setOnBeforeTextChange(onBeforeTextChange)
    return () => input.setOnBeforeTextChange(undefined)
  }, [onBeforeTextChange])

  useLayoutEffect(() => {
    if (observesSelection === false) return
    const input = inputRef.current
    if (input === null) return
    const subscription = input.addOnSelectionChangedListener((change) => {
      committedProps.current.onSelectionChanged?.(change)
    })
    return subscription.remove
  }, [observesSelection])

  useImperativeHandle(ref, () => {
    const input = inputRef.current
    if (input === null) {
      throw new Error('TextInput native view is not mounted.')
    }
    return input
  }, [])

  const layoutCss = viewCss(withLayoutDefaults(multiline ? multilineLayout : singleLineLayout, layout), style)
  const css = multiline ? scrollContainerCss(layoutCss) : layoutCss
  const elementStyle = isUserInteractionEnabled === false ? withoutPointerEvents(css) : css
  if (multiline) {
    return <textarea className="rn rn-input" style={elementStyle} tabIndex={isUserInteractionEnabled === false ? -1 : undefined} aria-disabled={disabledAttribute(isUserInteractionEnabled, true)} defaultValue={initialText.current} placeholder={placeholder} ref={attachInput} />
  }
  return <input className="rn rn-input" type="text" style={elementStyle} tabIndex={isUserInteractionEnabled === false ? -1 : undefined} aria-disabled={disabledAttribute(isUserInteractionEnabled, true)} defaultValue={initialText.current} placeholder={placeholder} ref={attachInput} />
}
