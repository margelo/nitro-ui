import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'keywords',
  displayName: 'Keywords',
  description: 'Parameter names that are Swift keywords.',
  families: ['small'],
  parameters: [
    { name: 'default', title: 'Default', type: 'boolean' },
    { name: 'in', title: 'In', type: 'string', default: 'x' },
    { name: 'class', title: 'Class', type: 'enum', options: [{ value: 'a', title: 'A' }] },
  ],
  placeholder: null,
  timeline() {
    return { entries: [], refresh: 'never' }
  },
  render() {
    return <Text>x</Text>
  },
})
