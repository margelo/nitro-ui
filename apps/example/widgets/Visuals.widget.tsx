/** @jsxImportSource nitro-ui-widgets */
import { Platform } from 'nitro-ui-core'
import { Box, Capsule, Circle, Column, defineWidget, Divider, Icon, Image, Rectangle, Row, Spacer, Text, type IconProps } from 'nitro-ui-widgets'

interface VisualsData {
  tag: string
}

const starSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'star.fill' },
  android: { materialSymbol: 'star' },
})

const boltSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'bolt.fill' },
  android: { materialSymbol: 'bolt' },
})

const paletteSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'paintpalette.fill' },
  android: { materialSymbol: 'palette' },
})

export default defineWidget<VisualsData>({
  kind: 'example-visuals',
  displayName: { en: 'Visuals & Media', de: 'Grafik & Medien' },
  description: {
    en: 'Tests shapes, gradients, dividers, cross-platform icons, bundled assets, and preloaded images.',
    de: 'Testet Formen, Verlaeufe, Trennlinien, Icons, gebuendelte Assets und vorgeladene Bilder.',
  },
  families: ['small', 'medium', 'large'],
  background: '#0F172A',
  backgroundGradient: { colors: ['#0F172A', '#1E1B4B'], direction: 'diagonal' },
  containerBackgroundRemovable: true,
  placeholder: { tag: 'Visuals' },
  timeline() {
    return {
      entries: [
        {
          date: new Date(),
          url: '/widgets/visuals',
          data: { tag: 'Shapes & Media' },
        },
      ],
      refresh: 'never',
    }
  },
  render(data, context) {
    if (context.family === 'small') {
      return (
        <Column alignment="start" spacing={8} fillWidth fillHeight>
          <Row alignment="center" spacing={6} fillWidth>
            <Icon image={paletteSymbol} size={16} color="#38BDF8" />
            <Text variant="caption" weight="bold" color="onPrimaryContainer" background="primaryContainer" cornerRadius={6} padding={3} maxLines={1}>
              {data.tag}
            </Text>
          </Row>
          <Row alignment="center" spacing={8} fillWidth>
            <Image source={{ asset: 'badge.png' }} contentMode="fill" width={48} height={48} cornerRadius={10} />
            <Image
              source={{ key: 'example-avatar' }}
              contentMode="fill"
              width={48}
              height={48}
              cornerRadius={24}
              border={{ color: '#38BDF8', width: 1.5 }}
            />
          </Row>
          <Divider color="#334155" />
          <Row alignment="center" spacing={8} fillWidth>
            <Circle fillGradient={{ colors: ['#F43F5E', '#FB923C'], kind: 'radial' }} width={22} height={22} />
            <Rectangle
              radius={6}
              fillGradient={{ colors: ['#22D3EE', '#6366F1'], direction: 'diagonal' }}
              width={32}
              height={22}
            />
            <Capsule stroke="#34D399" lineWidth={2} width={36} height={20} />
          </Row>
        </Column>
      )
    }

    if (context.family === 'medium') {
      return (
        <Column alignment="start" spacing={8} fillWidth fillHeight>
          <Row alignment="center" spacing={6} fillWidth>
            <Icon image={starSymbol} size={16} color="#FBBF24" />
            <Text variant="headline" color="#F8FAFC">
              Visuals & Media
            </Text>
            <Spacer />
            <Text variant="caption" weight="semibold" color="onTertiaryContainer" background="tertiaryContainer" cornerRadius={6} padding={3}>
              Dynamic
            </Text>
            <Icon image={boltSymbol} size={16} color="#38BDF8" />
          </Row>
          <Divider color="outline" />
          <Row alignment="center" spacing={10} fillWidth>
            <Column alignment="center" spacing={4}>
              <Image source={{ asset: 'badge.png' }} contentMode="fill" width={58} height={58} cornerRadius={12} />
              <Text variant="caption" color="#94A3B8">
                Asset
              </Text>
            </Column>
            <Column alignment="center" spacing={4}>
              <Image
                source={{ key: 'example-avatar' }}
                contentMode="fill"
                width={58}
                height={58}
                cornerRadius={29}
                border={{ color: '#60A5FA', width: 2 }}
              />
              <Text variant="caption" color="#94A3B8">
                Preloaded
              </Text>
            </Column>
            <Column alignment="start" spacing={6} fillWidth>
              <Box
                alignment="center"
                fillWidth
                height={26}
                cornerRadius={8}
                backgroundGradient={{
                  colors: ['#0EA5E9', '#6366F1', '#EC4899'],
                  stops: [0, 0.5, 1],
                  direction: 'horizontal',
                }}
              >
                <Text variant="caption" weight="semibold" color="#FFFFFF">
                  Linear Stops
                </Text>
              </Box>
              <Row alignment="center" spacing={8}>
                <Circle fillGradient={{ colors: ['#FDE047', '#EF4444'], kind: 'radial' }} width={24} height={24} />
                <Circle fillGradient={{ colors: ['#38BDF8', '#A855F7', '#38BDF8'], kind: 'angular' }} width={24} height={24} />
                <Capsule fill="#10B981" width={40} height={20} />
                <Rectangle radius={5} stroke="#F472B6" lineWidth={2} width={28} height={20} />
              </Row>
            </Column>
          </Row>
        </Column>
      )
    }

    return (
      <Column alignment="start" spacing={10} fillWidth fillHeight>
        <Row alignment="center" spacing={8} fillWidth>
          <Icon image={paletteSymbol} size={20} color="#38BDF8" />
          <Text variant="title" weight="bold" color="#F8FAFC">
            Visuals & Media
          </Text>
          <Spacer />
          <Icon image={starSymbol} size={18} color="#FBBF24" />
          <Icon image={boltSymbol} size={18} color="#34D399" />
        </Row>

        <Divider color="#334155" />

        <Row alignment="center" spacing={12} fillWidth>
          <Column alignment="center" spacing={4}>
            <Image source={{ asset: 'badge.png' }} contentMode="fill" width={72} height={72} cornerRadius={14} />
            <Text variant="caption" color="#CBD5E1">
              Asset fill
            </Text>
          </Column>
          <Column alignment="center" spacing={4}>
            <Image source={{ asset: 'badge.png' }} contentMode="fit" width={72} height={72} background="#1E293B" cornerRadius={14} />
            <Text variant="caption" color="#CBD5E1">
              Asset fit
            </Text>
          </Column>
          <Column alignment="center" spacing={4}>
            <Image
              source={{ key: 'example-avatar' }}
              contentMode="fill"
              width={72}
              height={72}
              cornerRadius={36}
              border={{ color: '#38BDF8', width: 2 }}
            />
            <Text variant="caption" color="#CBD5E1">
              Preloaded key
            </Text>
          </Column>
        </Row>

        <Divider color="#334155" />

        <Text variant="caption" weight="bold" color="#94A3B8">
          SHAPES & GRADIENTS
        </Text>
        <Row alignment="center" spacing={10} fillWidth>
          <Rectangle
            radius={10}
            fillGradient={{ colors: ['#06B6D4', '#3B82F6'], direction: 'vertical' }}
            width={64}
            height={42}
          />
          <Rectangle
            radius={10}
            fillGradient={{ colors: ['#F97316', '#EC4899'], direction: 'diagonal' }}
            width={64}
            height={42}
          />
          <Circle fillGradient={{ colors: ['#FACC15', '#EF4444'], kind: 'radial' }} width={42} height={42} />
          <Circle fillGradient={{ colors: ['#38BDF8', '#A855F7', '#F472B6', '#38BDF8'], kind: 'angular' }} width={42} height={42} />
        </Row>
        <Row alignment="center" spacing={10} fillWidth>
          <Capsule fill="#10B981" width={84} height={24} />
          <Capsule stroke="#38BDF8" lineWidth={2} width={84} height={24} />
          <Rectangle radius={6} stroke="#F59E0B" lineWidth={2.5} width={64} height={24} />
        </Row>

        <Box
          alignment="center"
          fillWidth
          height={34}
          cornerRadius={10}
          backgroundGradient={{
            colors: ['#1D4ED8', '#7C3AED', '#DB2777'],
            stops: [0, 0.55, 1],
            direction: 'horizontal',
          }}
        >
          <Text variant="footnote" weight="semibold" color="#FFFFFF">
            Background Linear Gradient With Stops
          </Text>
        </Box>
      </Column>
    )
  },
})
