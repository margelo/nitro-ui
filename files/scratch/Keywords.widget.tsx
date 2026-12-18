export default defineWidget({
  kind: 'kw',
  displayName: 'Keywords',
  description: 'Keyword parameter names',
  families: ['small'],
  parameters: [
    { name: 'default', title: 'Default', type: 'enum', default: 'x', options: [{ value: 'x', title: 'X' }, { value: 'y', title: 'Y' }] },
    { name: 'in', title: 'In', type: 'dynamic' },
    { name: 'class', title: 'Class', type: 'boolean', default: true },
    { name: 'var', title: 'Var', type: 'string' },
  ],
  placeholder: {},
  timeline() { return { entries: [], refresh: 'never' } },
  render: () => null,
})
