import { expect, test } from 'bun:test'
import { Text, created, mount } from './listHarness'
import type { FakeView } from './listHarness'

function onlyLabel(): FakeView {
  const labels = created.filter(view => view.kind === 'text')
  if (labels.length !== 1) throw new Error(`Expected one label, got ${labels.length}`)
  return labels[0] as FakeView
}

test('role updates reach the native view and none/presentation/removal clear it', () => {
  const app = mount()
  app.render(<Text role="heading">Title</Text>)
  const view = onlyLabel()
  expect(view.role).toBe('heading')

  app.render(<Text role="button">Title</Text>)
  expect(onlyLabel()).toBe(view)
  expect(view.role).toBe('button')

  app.render(<Text role="none">Title</Text>)
  expect(view.role).toBeUndefined()

  app.render(<Text role="link">Title</Text>)
  expect(view.role).toBe('link')

  app.render(<Text role="presentation">Title</Text>)
  expect(view.role).toBeUndefined()

  app.render(<Text role="alert">Title</Text>)
  expect(view.role).toBe('alert')

  app.render(<Text>Title</Text>)
  expect(view.role).toBeUndefined()
  console.log('ROLE_SEQUENCE_OK')
  app.unmount()
})

test('mounting with presentation never stores a role string', () => {
  const app = mount()
  app.render(<Text role="presentation">Decorative</Text>)
  const view = onlyLabel()
  expect(view.role).toBeUndefined()
  app.render(<Text role="img">Decorative</Text>)
  expect(view.role).toBe('img')
  console.log('ROLE_MOUNT_OK')
  app.unmount()
})
