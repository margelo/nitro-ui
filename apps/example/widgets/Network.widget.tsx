/** @jsxImportSource nitro-ui-widgets */
import 'nitro-ui-widgets/fetch'
import { Platform } from 'nitro-ui-core'
import { Column, defineWidget, Icon, Row, Spacer, Text, type IconProps } from 'nitro-ui-widgets'
import { defaultNetworkURL, readNetworkConfig } from './state'

interface NetworkData {
  url: string
  status: string
  summary: string
  elapsedMs: number
  ok: boolean
}

const cloudSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'network' },
  android: { materialSymbol: 'cloud' },
})

export default defineWidget<NetworkData>({
  kind: 'example-network',
  displayName: { en: 'Extension Fetch', de: 'Netzwerk-Abruf' },
  description: {
    en: 'Tests headless fetch, Headers, URL, AbortController, and TextEncoder/TextDecoder in widgets.',
    de: 'Testet fetch, Headers, URL, AbortController und TextEncoder/TextDecoder im Widget.',
  },
  families: ['small', 'medium'],
  background: '#0F172A',
  placeholder: {
    url: defaultNetworkURL,
    status: 'READY',
    summary: 'Waiting for fetch',
    elapsedMs: 0,
    ok: true,
  },
  async timeline() {
    const config = readNetworkConfig()
    const parsedURL = new URL(config.url)
    const headers = new Headers({ 'X-Nitro-Widget': 'example-network' })
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3500)
    const started = Date.now()

    let data: NetworkData
    try {
      const response = await fetch(parsedURL.toString(), { headers: headers, signal: controller.signal })
      const text = await response.text()
      const encoded = new TextEncoder().encode(text)
      const decoded = new TextDecoder().decode(encoded)
      data = {
        url: parsedURL.host + parsedURL.pathname,
        status: `HTTP ${response.status}`,
        summary: `${encoded.byteLength} bytes: ${decoded.slice(0, 48).replace(/\s+/g, ' ')}`,
        elapsedMs: Date.now() - started,
        ok: response.ok,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      data = {
        url: parsedURL.host + parsedURL.pathname,
        status: 'OFFLINE',
        summary: message.slice(0, 60),
        elapsedMs: Date.now() - started,
        ok: false,
      }
    } finally {
      clearTimeout(timer)
    }

    return {
      entries: [
        {
          date: new Date(),
          url: '/widgets/network',
          data: data,
        },
      ],
      refresh: new Date(Date.now() + 15 * 60_000),
    }
  },
  render(data, context) {
    const badgeColor = data.ok ? '#10B981' : '#F59E0B'
    if (context.family === 'small') {
      return (
        <Column alignment="start" spacing={6} fillWidth fillHeight>
          <Row alignment="center" spacing={5} fillWidth>
            <Icon image={cloudSymbol} size={15} color={badgeColor} />
            <Text variant="caption" weight="bold" color={badgeColor}>
              {data.status}
            </Text>
          </Row>
          <Text variant="caption" monospaced color="#94A3B8" maxLines={1}>
            {data.url}
          </Text>
          <Text variant="caption" color="#E2E8F0" maxLines={3}>
            {data.summary}
          </Text>
          <Spacer />
          <Text variant="caption" monospaced color="#64748B">
            {data.elapsedMs} ms
          </Text>
        </Column>
      )
    }

    return (
      <Column alignment="start" spacing={6} fillWidth fillHeight>
        <Row alignment="center" spacing={6} fillWidth>
          <Icon image={cloudSymbol} size={16} color={badgeColor} />
          <Text variant="headline" color="#F8FAFC">
            Headless Fetch
          </Text>
          <Spacer />
          <Text variant="caption" weight="bold" monospaced color="#FFFFFF" background={badgeColor} cornerRadius={6} padding={4}>
            {data.status}
          </Text>
        </Row>
        <Text variant="caption" monospaced color="#94A3B8" maxLines={1}>
          {data.url} ({data.elapsedMs} ms)
        </Text>
        <Text variant="footnote" color="#E2E8F0" maxLines={2}>
          {data.summary}
        </Text>
      </Column>
    )
  },
})
