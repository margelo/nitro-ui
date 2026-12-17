import { defineWidget } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'rec-demo',
  displayName: { en: 'Rec', de: 'Empf' },
  description: 'Recommendations demo',
  families: ['small', 'medium'],
  backgroundGradient: { colors: ['#ff0000', '#0000ff'], stops: [0, 1], kind: 'radial' },
  contentMarginsDisabled: true,
  containerBackgroundRemovable: false,
  push: true,
  parameters: [
    { name: 'city', title: 'City', type: 'string', default: 'Paris' },
    { name: 'count', title: 'Count', type: 'number' },
    { name: 'when', title: 'When', type: 'date' },
    { name: 'link', title: 'Link', type: 'url' },
    { name: 'unit', title: 'Unit', type: 'enum', options: [{ value: 'c', title: 'Celsius' }, { value: 'f', title: 'Fahrenheit' }] },
    { name: 'days', title: 'Days', type: 'enumArray', options: [{ value: 'mon', title: 'Mon' }, { value: 'tue', title: 'Tue' }], default: ['mon'] },
    { name: 'person', title: 'Person', type: 'contact' },
    { name: 'place', title: 'Place', type: 'location' },
    { name: 'doc', title: 'Doc', type: 'file' },
  ],
  recommendations: [
    { description: { en: 'Paris weekdays', de: 'Paris Wochentage' }, configuration: { city: 'Paris', count: 3, unit: 'c', days: ['mon', 'tue'], link: 'https://example.com', when: '2026-01-01T00:00:00Z' } },
    { description: 'Fahrenheit', configuration: { unit: 'f' } },
  ],
  placeholder: {},
  timeline: () => ({ entries: [], refresh: 'never' }),
  render: () => null,
})
