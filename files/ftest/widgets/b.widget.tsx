import { defineWidget } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'plain-push',
  displayName: 'Plain',
  description: 'No parameters',
  families: ['small'],
  background: '#ffffff',
  backgroundGradient: { colors: ['red'], direction: 'diagonal' },
  contentMarginsDisabled: true,
  push: true,
  placeholder: {},
  timeline: () => ({ entries: [], refresh: 'never' }),
  render: () => null,
})
