import { expect, test } from 'bun:test'
import { Text, View, mount } from './listHarness'

test('testID reaches the native view and follows updates', () => {
  const app = mount()
  app.render(<View testID="profile"><Text testID="name">Ada</Text></View>)
  const view = app.root.children[0]
  const text = view?.children[0]
  expect(view?.testID).toBe('profile')
  expect(text?.testID).toBe('name')

  app.render(<View testID="account"><Text testID="name">Ada</Text></View>)
  expect(app.root.children[0]).toBe(view)
  expect(view?.testID).toBe('account')
  app.unmount()
})

test('removing testID clears it on the native view', () => {
  const app = mount()
  app.render(<View testID="profile" />)
  const view = app.root.children[0]
  expect(view?.testID).toBe('profile')

  app.render(<View />)
  expect(app.root.children[0]).toBe(view)
  expect(view?.testID).toBeUndefined()
  app.unmount()
})
