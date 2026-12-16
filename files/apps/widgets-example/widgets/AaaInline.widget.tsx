/** @jsxImportSource nitro-ui-widgets */
import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'inlineonly',
  displayName: 'Inline only',
  description: 'iOS lock screen only.',
  families: ['accessoryInline'],
  placeholder: null,
  timeline() {
    return { entries: [{ date: new Date(), data: null }], refresh: 'never' }
  },
  render() {
    return <Text>INLINE_ONLY_MARKER</Text>
  },
})
