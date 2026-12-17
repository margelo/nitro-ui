/** @jsxImportSource nitro-ui-widgets */
import { Platform } from 'nitro-ui-core'
import { Column, defineWidget, Gauge, Icon, Image, Row, Spacer, Text, type IconProps } from 'nitro-ui-widgets'

interface LockScreenData {
  level: number
  secretCode: string
  label: string
}

const shieldSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'lock.shield.fill' },
  android: { materialSymbol: 'lock' },
})

const sparkSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'sparkles' },
  android: { materialSymbol: 'star' },
})

export default defineWidget<LockScreenData>({
  kind: 'example-lockscreen',
  displayName: { en: 'Lock Screen & Modes', de: 'Sperrbildschirm & Modi' },
  description: {
    en: 'Tests Lock Screen families, accentable tinting, privacySensitive, and renderingModes.',
    de: 'Testet Sperrbildschirm-Groessen, Akzentfarbe, Datenschutz und Darstellungsmodi.',
  },
  families: ['accessoryCircular', 'accessoryRectangular', 'accessoryInline', 'small', 'medium'],
  background: '#18181B',
  placeholder: {
    level: 84,
    secretCode: '4829',
    label: 'Vault',
  },
  timeline() {
    return {
      entries: [
        {
          date: new Date(),
          url: '/widgets/lockscreen',
          data: {
            level: 84,
            secretCode: '4829',
            label: 'Vault',
          },
        },
      ],
      refresh: 'never',
    }
  },
  render(data, context) {
    if (context.family === 'accessoryCircular') {
      return <Gauge value={data.level} total={100} style="circular" label={`${data.level}`} color="#38BDF8" accentable />
    }

    if (context.family === 'accessoryInline') {
      return (
        <Row alignment="center" spacing={4}>
          <Icon image={shieldSymbol} size={13} />
          <Text variant="caption" maxLines={1}>
            {data.label} {data.level}%
          </Text>
        </Row>
      )
    }

    if (context.family === 'accessoryRectangular') {
      return (
        <Column alignment="start" spacing={2} fillWidth fillHeight>
          <Row alignment="center" spacing={4} fillWidth>
            <Icon image={shieldSymbol} size={12} accentable />
            <Text variant="caption" weight="bold" accentable>
              {data.label}
            </Text>
            <Spacer />
            <Text variant="caption" monospaced privacySensitive>
              PIN {data.secretCode}
            </Text>
          </Row>
          <Gauge value={data.level} total={100} style="linear" color="#38BDF8" fillWidth />
        </Column>
      )
    }

    if (context.family === 'small') {
      return (
        <Column alignment="start" spacing={6} fillWidth fillHeight>
          <Row alignment="center" spacing={6} fillWidth>
            <Icon image={shieldSymbol} size={16} color="#38BDF8" accentable />
            <Text variant="caption" weight="bold" color="#F4F4F5" accentable>
              MODES
            </Text>
            <Spacer />
            <Image
              source={{ asset: 'badge.png' }}
              contentMode="fill"
              width={24}
              height={24}
              cornerRadius={6}
              renderingModes={['fullColor']}
            />
            <Icon image={sparkSymbol} size={16} color="#38BDF8" renderingModes={['accented', 'vibrant']} accentable />
          </Row>
          <Text variant="caption" color="#A1A1AA">
            Privacy-sensitive code:
          </Text>
          <Text variant="title" weight="bold" monospaced color="#FAFAFA" privacySensitive>
            {data.secretCode}
          </Text>
          <Spacer />
          <Gauge value={data.level} total={100} style="linear" color="#38BDF8" accentable fillWidth />
        </Column>
      )
    }

    return (
      <Column alignment="start" spacing={8} fillWidth fillHeight>
        <Row alignment="center" spacing={8} fillWidth>
          <Icon image={shieldSymbol} size={18} color="#38BDF8" accentable />
          <Text variant="headline" color="#FAFAFA" accentable>
            Lock Screen & Rendering Modes
          </Text>
          <Spacer />
          <Gauge value={data.level} total={100} style="circular" color="#38BDF8" label={`${data.level}`} width={36} height={36} accentable />
        </Row>
        <Row alignment="center" spacing={10} fillWidth>
          <Column alignment="start" spacing={3} fillWidth>
            <Text variant="caption" color="#A1A1AA">
              Redacted on locked screen:
            </Text>
            <Text variant="title" weight="bold" monospaced color="#F4F4F5" privacySensitive>
              PIN {data.secretCode}
            </Text>
          </Column>
          <Column alignment="center" spacing={3}>
            <Image
              source={{ asset: 'badge.png' }}
              contentMode="fill"
              width={44}
              height={44}
              cornerRadius={10}
              renderingModes={['fullColor']}
            />
            <Icon image={sparkSymbol} size={28} color="#38BDF8" renderingModes={['accented', 'vibrant']} accentable />
            <Text variant="caption" color="#A1A1AA">
              Mode-gated
            </Text>
          </Column>
        </Row>
      </Column>
    )
  },
})
