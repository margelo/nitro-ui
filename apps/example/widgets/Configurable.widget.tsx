/** @jsxImportSource nitro-ui-widgets */
import { Column, defineWidget, Divider, Row, Spacer, Text, type WidgetColor } from 'nitro-ui-widgets'

interface ConfigurableData {
  updatedLabel: string
}

const themeColors: Record<'indigo' | 'emerald' | 'amber', { accent: WidgetColor; surface: WidgetColor }> = {
  indigo: { accent: '#818CF8', surface: '#1E1B4B' },
  emerald: { accent: '#34D399', surface: '#064E3B' },
  amber: { accent: '#FBBF24', surface: '#451A03' },
}

export default defineWidget({
  kind: 'example-configurable',
  displayName: { en: 'Configurable Params', de: 'Konfigurierbar' },
  description: {
    en: 'Tests string, number, boolean, enum, optional enum, and dynamic Edit Widget parameters.',
    de: 'Testet Text-, Zahlen-, Bool-, Enum- und dynamische Widget-Parameter.',
  },
  families: ['small', 'medium', 'large'],
  background: '#111827',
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
          data: { updatedLabel: `Rendered ${time} (${context.colorScheme ?? 'auto'} / ${context.locale ?? 'sys'})` },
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

    if (context.family === 'small') {
      return (
        <Column alignment="start" spacing={5} fillWidth fillHeight>
          <Row alignment="center" fillWidth>
            <Text variant="caption" weight="bold" color={palette.accent} maxLines={1}>
              {config.heading}
            </Text>
            <Spacer />
            <Text variant="caption" color="#9CA3AF">
              {config.theme}
            </Text>
          </Row>
          <Text variant="title" weight="bold" monospaced color="#F9FAFB">
            {config.goal}
          </Text>
          <Text variant="caption" color="#CBD5E1" maxLines={1}>
            Offset: {config.offset}
          </Text>
          <Text variant="caption" color="#94A3B8" maxLines={1}>
            Project: {projectLabel}
          </Text>
          <Spacer />
          <Text variant="caption" color="#64748B" maxLines={1}>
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
            <Text variant="caption" color="#F9FAFB" background={palette.surface} cornerRadius={6} padding={4}>
              {config.theme} / {badgeLabel}
            </Text>
          </Row>
          <Divider color="#374151" />
          <Row alignment="center" spacing={10} fillWidth>
            <Column alignment="start" spacing={3} fillWidth>
              <Text variant="caption" color="#9CA3AF">
                Goal: {config.goal} (offset {config.offset})
              </Text>
              <Text variant="caption" color="#9CA3AF">
                Compact: {compactLabel}
              </Text>
            </Column>
            <Column alignment="end" spacing={3}>
              <Text variant="caption" color="#9CA3AF">
                Dynamic Project
              </Text>
              <Text variant="footnote" weight="semibold" color="#F9FAFB" maxLines={1}>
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
          <Text variant="caption" color="#9CA3AF">
            {data.updatedLabel}
          </Text>
        </Row>
        <Divider color="#374151" />
        <Column alignment="start" spacing={6} fillWidth padding={10} background={palette.surface} cornerRadius={12}>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color="#CBD5E1">
              string (heading)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color="#FFFFFF">
              {config.heading}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color="#CBD5E1">
              number (goal / offset)
            </Text>
            <Spacer />
            <Text variant="footnote" monospaced weight="semibold" color="#FFFFFF">
              {config.goal} / {config.offset}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color="#CBD5E1">
              boolean (compact)
            </Text>
            <Spacer />
            <Text variant="footnote" monospaced weight="semibold" color="#FFFFFF">
              {compactLabel}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color="#CBD5E1">
              enum (theme)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color={palette.accent}>
              {config.theme}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color="#CBD5E1">
              optional enum (badge)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color="#FFFFFF">
              {badgeLabel}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color="#CBD5E1">
              dynamic (project)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color="#FFFFFF">
              {projectLabel}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color="#CBD5E1">
              entity (workspace)
            </Text>
            <Spacer />
            <Text variant="footnote" weight="semibold" color="#FFFFFF" maxLines={1}>
              {workspaceLabel}
            </Text>
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="footnote" color="#CBD5E1">
              contact / location / file
            </Text>
            <Spacer />
            <Text variant="caption" color="#CBD5E1" maxLines={1}>
              {assigneeLabel} · {officeLabel} · {attachmentLabel}
            </Text>
          </Row>
        </Column>
      </Column>
    )
  },
})
