import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Reproducer for margelo/nitro-ui#1240. The iOS view cannot run under bun, so this
// checks the Swift source: a UITextField only dismisses the keyboard on Return when
// its delegate implements textFieldShouldReturn(_:) and resigns first responder.
const source = readFileSync(
  join(
    import.meta.dir,
    '../Sources/NitroUIRenderer/Components/TextInput/SingleLineTextInputView.swift'
  ),
  'utf8'
)

describe('SingleLineTextInputView (iOS)', () => {
  test('is its own UITextFieldDelegate', () => {
    expect(source).toContain('UITextFieldDelegate')
    expect(source).toContain('delegate = self')
  })

  test('dismisses the keyboard when Return is pressed (#1240)', () => {
    const match = source.match(
      /func textFieldShouldReturn\(_ textField: UITextField\)[^{]*\{([\s\S]*?)\n  \}/
    )
    expect(match).not.toBeNull()
    expect(match![1]).toContain('resignFirstResponder()')
  })
})
