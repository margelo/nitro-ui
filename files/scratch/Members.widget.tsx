export default defineWidget({
  kind: 'members',
  displayName: 'Members',
  description: 'Names that are also AppIntent members',
  families: ['small'],
  parameters: [
    { name: 'perform', title: 'Perform', type: 'boolean', default: true },
    { name: 'parameterSummary', title: 'Summary', type: 'string' },
  ],
  placeholder: {},
  timeline() { return { entries: [], refresh: 'never' } },
  render: () => null,
})
