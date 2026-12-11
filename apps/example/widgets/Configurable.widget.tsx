/** @jsxImportSource nitro-ui-widgets */
import { Column, defineWidget, Divider, Row, Spacer, Text, type WidgetColor } from 'nitro-ui-widgets'

interface ConfigurableData {
  updatedLabel: string
}

const themeColors: Record<'indigo' | 'emerald' | 'amber', { accent: WidgetColor; surface: WidgetColor }> = {
  indigo: { accent: { light: '#4F46E5', dark: '#818CF8' }, surface: { light: '#EEF2FF', dark: '#1E1B4B' } },
  emerald: { accent: { light: '#059669', dark: '#34D399' }, surface: { light: '#ECFDF5', dark: '#064E3B' } },
  amber: { accent: { light: '#D97706', dark: '#FBBF24' }, surface: { light: '#FFFBEB', dark: '#451A03' } },
}

const primaryInk: WidgetColor = { light: '#0F172A', dark: '#F9FAFB' }
const secondaryInk: WidgetColor = { light: '#475569', dark: '#CBD5E1' }
const mutedInk: WidgetColor = { light: '#64748B', dark: '#9CA3AF' }
const dividerInk: WidgetColor = { light: '#E2E8F0', dark: '#374151' }

export default defineWidget({
  kind: 'example-configurable',
  displayName: { en: 'Configurable Params', de: 'Konfigurierbar' },
  description: {
    en: 'Tests adaptive light/dark colors, live environment rendering, and Edit Widget parameters.',
    de: 'Testet adaptive Hell/Dunkel-Farben, Live-Umgebung und Widget-Parameter.',
  },
  families: ['small', 'medium', 'large'],
  background: { light: '#F8FAFC', dark: '#111827' },
  push: true,
  parameters: [
    { name: 'heading', title: { en: 'Heading', de: 'Titel' }, type: 'string', default: 'Nitro' },
    { name: 'goal', title: { en: 'Goal', de: 'Ziel' }, type: 'number', default: 10 },
    { name: 'offset', title: { en: 'Offset', de: 'Versatz' }, type: 'number', default: -2 },
    { name: 'compact', title: { en: 'Compact Mode', de: 'Kompakt' }, type: 'boolean', default: false },
    { name: 'launchDate', title: { en: 'Launch Date', de: 'Startdatum' }, type: 'date', default: '2026-01-01T00:00:00.000Z' },
    { name: 'docsUrl', title: { en: 'Docs URL', de: 'Doku-URL' }, type: 'url', default: 'https://nitro.margelo.com' },
    {
      name: 'theme',
      title: { en: 'Theme', de: 'Farbschema' },
      type: 'enum',
      default: 'indigo',
      options: [
        { value: 'indigo', title: { en: 'Indigo', de: 'Indigo' } },
        { value: 'emerald', title: { en: 'Emerald', de: 'Smaragd' } },
        { value: 'amber', title: { en: 'Amber', de: 'Bernstein' } },
      ],
    },
    {
      name: 'badge',
      title: { en: 'Optional Badge', de: 'Abzeichen' },
      type: 'enum',
      options: [
        { value: 'beta', title: 'Beta' },
        { value: 'pro', title: 'Pro' },
      ],
    },
    {
      name: 'tags',
      title: { en: 'Tags', de: 'Schlagwoerter' },
      type: 'enumArray',
      default: ['ios'],
      options: [
        { value: 'ios', title: 'iOS' },
        { value: 'android', title: 'Android' },
        { value: 'widgets', title: 'Widgets' },
      ],
    },
    { name: 'project', title: { en: 'Dynamic Project', de: 'Projekt' }, type: 'dynamic' },
    { name: 'workspace', title: { en: 'Workspace Entity', de: 'Arbeitsbereich' }, type: 'entity' },
    { name: 'assignee', title: { en: 'Assignee Contact', de: 'Kontakt' }, type: 'contact' },
    { name: 'office', title: { en: 'Office Location', de: 'Standort' }, type: 'location' },
    { name: 'attachment', title: { en: 'Attachment File', de: 'Datei' }, type: 'file' },
  ] as const,
  recommendations: [
    {
      description: { en: 'Emerald Sprint Goal', de: 'Smaragd-Sprintziel' },
      configuration: { heading: 'Sprint', theme: 'emerald', goal: 25, tags: ['ios', 'android'] },
    },
    {
      description: { en: 'Amber Compact Focus', de: 'Bernstein Kompakt' },
      configuration: { heading: 'Focus', theme: 'amber', compact: true, goal: 12 },
    },
  ],
  placeholder: { updatedLabel: 'Defaults' } satisfies ConfigurableData,
  timeline(context) {
    const now = new Date()
    const time = now.toTimeString().slice(0, 5)
    return {
      entries: [
        {
          date: now,
          url: `/widgets/configurable/${encodeURIComponent(context.configuration.theme)}`,
          relevance: { score: context.configuration.compact ? 40 : 85, duration: 3600 },
          data: { updatedLabel: time },
        },
      ],
      refresh: 'never',
    }
  },
  render(data, context) {
    const config = context.configuration
    const palette = themeColors[config.theme]
    const badgeLabel = config.badge ?? 'none'
    const projectLabel = config.project ?? 'unset'
    const workspaceLabel = config.workspace !== undefined ? `${config.workspace.title} (${String(config.workspace.fields?.tier ?? 'std')})` : 'unset'
    const assigneeLabel = config.assignee?.displayName ?? 'unset'
    const officeLabel = config.office?.locality ?? config.office?.name ?? 'unset'
    const attachmentLabel = config.attachment?.filename ?? 'unset'
    const compactLabel = config.compact ? 'true' : 'false'
    const tagsLabel = config.tags.length > 0 ? config.tags.join(',') : 'none'
    const launchLabel = config.launchDate.toISOString().slice(0, 10)
    const schemeLabel = context.colorScheme ?? 'auto'
    const modeLabel = context.renderingMode ?? 'fullColor'
    const bgLabel = context.showsContainerBackground === false ? 'no-bg' : 'bg'
    const dirLabel = context.layoutDirection ?? 'ltr'
    const envSummary = `${schemeLabel} · ${modeLabel} · ${bgLabel} · ${dirLabel}`

    if (context.family === 'small') {
      return (
        <Column alignment="start" spacing={5} fillWidth fillHeight>
          <Row alignment="center" fillWidth>
            <Text variant="caption" weight="bold" color={palette.accent} maxLines={1}>
              {config.heading}
            </Text>
            <Spacer />
            <Text variant="caption" color={mutedInk}>
              {schemeLabel}
            </Text>
          </Row>
          <Text variant="title" weight="bold" monospaced color={primaryInk}>
            {config.goal}
          </Text>
          <Text variant="caption" color={secondaryInk} maxLines={1}>
            Mode: {modeLabel} ({bgLabel})
          </Text>
          <Text variant="caption" color={mutedInk} maxLines={1}>
            Project: {projectLabel}
          </Text>
          <Spacer />
          <Text variant="caption" color={mutedInk} maxLines={1}>
            Tags: {tagsLabel} | {launchLabel}
          </Text>
        </Column>
      )
    }

    if (context.family === 'medium') {
      return (
        <Column alignment="start" spacing={6} fillWidth fillHeight>
          <Row alignment="center" fillWidth>
            <Text variant="headline" color={palette.accent} maxLines={1}>
              {config.heading}
            </Text>
            <Spacer />
            <Text variant="caption" color={primaryInk} background={palette.surface} cornerRadius={6} padding={4}>
              {config.theme} / {badgeLabel}
            </Text>
          </Row>
          <Divider color={dividerInk} />
          <Row alignment="center" spacing={10} fillWidth>
            <Column alignment="start" spacing={3} fillWidth>
              <Text variant="caption" color={mutedInk}>
                Goal: {config.goal} (offset {config.offset})
              </Text>
              <Text variant="caption" color={mutedInk} maxLines={1}>
                {envSummary}
              </Text>
            </Column>
            <Column alignment="end" spacing={3}>
              <Text variant="caption" color={mutedInk}>
                Dynamic Project
              </Text>
              <Text variant="footnote" weight="semibold" color={primaryInk} maxLines={1}>
                {projectLabel}
              </Text>
            </Column>
          </Row>
        </Column>
      )
    }

    return (
      <Column alignment="start" spacing={8} fillWidth fillHeight>
        <Row alignment="center" fillWidth>
          <Text variant="title" weight="bold" color={palette.accent} maxLines={1}>
            {config.heading}
          </Text>
          <Spacer />
          <Text variant="caption" color={mutedInk} maxLines={1}>
            {data.updatedLabel} · {schemeLabel} · {context.locale ?? 'sys'}
          </Text>
        </Row>
        <Divider color={dividerInk} />
        <Column alignment="start" spacing={6} fillWidth padding={10} background={palette.surface} cornerRadius={12}>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color={secondaryInk}>
              environment
            </Text>
            <Spacer />
            <Text variant="caption" monospaced weight="semibold" color={primaryInk} maxLines={1}>
              {envSummary}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color={secondaryInk}>
              number (goal / offset)
            </Text>
            <Spacer />
            <Text variant="footnote" monospaced weight="semibold" color={primaryInk}>
              {config.goal} / {config.offset}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color={secondaryInk}>
              boolean (compact)
            </Text>
            <Spacer />
            <Text variant="footnote" monospaced weight="semibold" color={primaryInk}>
              {compactLabel}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color={secondaryInk}>
              enum (theme)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color={palette.accent}>
              {config.theme}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color={secondaryInk}>
              optional enum (badge)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color={primaryInk}>
              {badgeLabel}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color={secondaryInk}>
              dynamic (project)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color={primaryInk}>
              {projectLabel}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color={secondaryInk}>
              entity (workspace)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color={primaryInk} maxLines={1}>
              {workspaceLabel}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color={secondaryInk}>
              contact / location / file
            </Text>
            <Spacer />
            <Text variant="caption" color={secondaryInk} maxLines={1}>
              {assigneeLabel} · {officeLabel} · {attachmentLabel}
            </Text>
          </Row>
        </Column>
      </Column>
    )
  },
})
