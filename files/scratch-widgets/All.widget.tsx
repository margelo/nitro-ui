import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'scores-live',
  displayName: { en: 'Scores', de: 'Spielstände' },
  description: 'Live "scores"\nfor a team.',
  families: ['small', 'medium'],
  background: '#000000',
  parameters: [
    { name: 'team', title: 'Team', type: 'dynamic' },
    { name: 'league', title: { de: 'Liga', en: 'League' }, type: 'enum', default: 'nba', options: [{ value: 'nba', title: 'NBA' }, { value: 'nfl', title: { en: 'NFL', de: 'NFL DE' } }] },
    { name: 'region', title: 'Region', type: 'enum', options: [{ value: 'us', title: 'US' }, { value: 'eu', title: 'EU' }] },
    { name: 'showOdds', title: 'Show odds', type: 'boolean', default: false },
    { name: 'limit', title: 'Limit', type: 'number', default: -2.5 },
    { name: 'nickname', title: 'Nickname', type: 'string', default: 'Fan' },
    { name: 'note', title: 'Note', type: 'string' },
    { name: 'threshold', title: 'Threshold', type: 'number' },
  ],
  placeholder: null,
  timeline() {
    return { entries: [], refresh: 'never' }
  },
  render() {
    return <Text>x</Text>
  },
})
