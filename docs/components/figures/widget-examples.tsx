'use client'

import { useEffect, useRef, useState } from 'react'
import { Choices } from './component-example'
import { DemoFigure } from './demo-figure'
import styles from './widget-examples.module.css'

type WidgetSizeOption = 'small' | 'medium' | 'large'

export function HomeScreenWidgetFigure() {
  const [family, setFamily] = useState<WidgetSizeOption>('medium')

  let widgetSizeClass: string
  if (family === 'small') widgetSizeClass = styles.widgetSmall
  else if (family === 'medium') widgetSizeClass = styles.widgetMedium
  else widgetSizeClass = styles.widgetLarge

  return (
    <DemoFigure
      file="NextEvent.widget.tsx"
      label="Interactive Home Screen widget showing small, medium, and large layouts"
      caption="Switch widget sizes to see how a single defineWidget adapts across families."
      controls={<Choices label="Widget family" options={['small', 'medium', 'large'] as const} value={family} onChange={setFamily} />}
      code={
        <>
          <span><b>defineWidget</b>({'{'}</span>
          <span>{'  '}kind: <i>&apos;next-event&apos;</i>,</span>
          <span data-active={true}>{'  '}families: [<i>&apos;small&apos;</i>, <i>&apos;medium&apos;</i>, <i>&apos;large&apos;</i>],</span>
          <span>{'  '}backgroundGradient: {'{'}</span>
          <span>{'    '}colors: [<i>&apos;#0F172A&apos;</i>, <i>&apos;#1E1B4B&apos;</i>],</span>
          <span>{'    '}direction: <i>&apos;diagonal&apos;</i>,</span>
          <span>{'  }'},</span>
          <span data-active={true}>{'  '}render(event, {'{'} family: <i>&apos;{family}&apos;</i> {'}'}) {'{'}</span>
          <span>{'    '}return &lt;<b>Column</b> spacing={'{4}'}&gt;</span>
          <span>{'      '}&lt;<b>Text</b> variant=<i>&quot;headline&quot;</i>&gt;{'{event.title}'}&lt;/<b>Text</b>&gt;</span>
          <span>{'      '}&lt;<b>DateText</b> format=<i>&quot;relative&quot;</i> /&gt;</span>
          <span>{'    '}&lt;/<b>Column</b>&gt;</span>
          <span>{'  }'}</span>
          <span>{'}'})</span>
        </>
      }
    >
      <div className={styles.wallpaper}>
        <div className={`${styles.widgetCard} ${widgetSizeClass}`}>
          <div className={styles.widgetRow}>
            <span className={styles.kicker} style={{ color: '#38bdf8' }}>Next Event</span>
            <span className={styles.pill}>Smart Stack · 85</span>
          </div>
          <div>
            <div className={styles.heading}>Design Standup</div>
            <div className={`${styles.sub} ${styles.mono}`} style={{ color: '#a5b4fc' }}>in 14 min · 10:00 AM</div>
          </div>
          {family !== 'small' && (
            <div className={styles.widgetRow} style={{ paddingTop: 4, borderTop: '1px solid #ffffff1c' }}>
              <span className={styles.sub}>Room 4B · Mobile Core</span>
              <span className={styles.pill} style={{ background: '#38bdf826', color: '#7dd3fc' }}>{family}</span>
            </div>
          )}
          {family === 'large' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, paddingTop: 4 }}>
              <div className={styles.widgetRow} style={{ padding: '5px 7px', borderRadius: 8, background: '#ffffff12' }}>
                <span>11:30 · Widgets Review</span>
                <span className={styles.mono} style={{ opacity: 0.7 }}>30m</span>
              </div>
              <div className={styles.widgetRow} style={{ padding: '5px 7px', borderRadius: 8, background: '#ffffff12' }}>
                <span>14:00 · Release Cut</span>
                <span className={styles.mono} style={{ opacity: 0.7 }}>45m</span>
              </div>
            </div>
          )}
        </div>
        <div className={styles.appGrid} aria-hidden="true">
          {['Notes', 'Calendar', 'Photos', 'NitroUI'].map((name) => (
            <div key={name} className={styles.appTile}>
              <span className={styles.appIcon} />
              <span className={styles.appLabel}>{name}</span>
            </div>
          ))}
        </div>
      </div>
    </DemoFigure>
  )
}

type ConfigTheme = 'indigo' | 'emerald' | 'amber'
type ConfigTag = 'ios' | 'android' | 'widgets'
type ActiveConfigField = 'theme' | 'tags' | 'workspace'

const configPalettes: Record<ConfigTheme, { bg: string; accent: string }> = {
  indigo: { bg: 'linear-gradient(135deg, #1e1b4b, #312e81)', accent: '#a5b4fc' },
  emerald: { bg: 'linear-gradient(135deg, #064e3b, #065f46)', accent: '#6ee7b7' },
  amber: { bg: 'linear-gradient(135deg, #451a03, #78350f)', accent: '#fcd34d' },
}

const entityChoices = [
  { id: 'ws-core', title: 'Nitro Core Team', subtitle: 'Pro · 12 members', tier: 'pro' },
  { id: 'ws-mobile', title: 'Mobile Widgets', subtitle: 'Enterprise · 28 members', tier: 'enterprise' },
] as const

export function WidgetConfigurationFigure() {
  const [theme, setTheme] = useState<ConfigTheme>('indigo')
  const [tags, setTags] = useState<ReadonlyArray<ConfigTag>>(['ios', 'android'])
  const [workspaceId, setWorkspaceId] = useState<'ws-core' | 'ws-mobile'>('ws-core')
  const [activeField, setActiveField] = useState<ActiveConfigField>('theme')

  const palette = configPalettes[theme]
  const workspace = entityChoices.find((item) => item.id === workspaceId) ?? entityChoices[0]

  function toggleTag(tag: ConfigTag) {
    setActiveField('tags')
    setTags((prev) => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter((item) => item !== tag) : prev
      }
      return [...prev, tag]
    })
  }

  return (
    <DemoFigure
      file="Sprint.widget.tsx"
      label="Interactive widget configuration preview with enum, enumArray, and structured entity pickers"
      caption="Adjust the parameters in the Edit Widget sheet to update context.configuration live."
      code={
        <>
          <span>parameters: [</span>
          <span data-active={activeField === 'theme'}>{'  '}{'{'} name: <i>&apos;theme&apos;</i>, type: <i>&apos;enum&apos;</i>, default: <i>&apos;{theme}&apos;</i> {'}'},</span>
          <span data-active={activeField === 'tags'}>{'  '}{'{'} name: <i>&apos;tags&apos;</i>, type: <i>&apos;enumArray&apos;</i>, default: [{tags.map((t) => `'${t}'`).join(', ')}] {'}'},</span>
          <span data-active={activeField === 'workspace'}>{'  '}{'{'} name: <i>&apos;workspace&apos;</i>, type: <i>&apos;entity&apos;</i> {'}'},</span>
          <span>{'  '}{'{'} name: <i>&apos;assignee&apos;</i>, type: <i>&apos;contact&apos;</i> {'}'},</span>
          <span>{'  '}{'{'} name: <i>&apos;office&apos;</i>, type: <i>&apos;location&apos;</i> {'}'},</span>
          <span>] as const,</span>
          <span>{' '}</span>
          <span>render(_data, {'{'} configuration {'}'}) {'{'}</span>
          <span data-active={activeField === 'workspace'}>{'  '}const ws = configuration.<b>workspace</b></span>
          <span>{'  '}return &lt;<b>Text</b>&gt;{'{ws?.title}'}&lt;/<b>Text</b>&gt;</span>
          <span>{'}'}</span>
        </>
      }
    >
      <div className={styles.wallpaper}>
        <div className={`${styles.widgetCard} ${styles.widgetMedium}`} style={{ background: palette.bg, minHeight: 68 }}>
          <div className={styles.widgetRow}>
            <span className={styles.heading} style={{ color: palette.accent }}>{workspace.title}</span>
            <span className={styles.pill}>{workspace.tier}</span>
          </div>
          <div className={styles.widgetRow}>
            <span className={styles.sub}>Tags: {tags.join(', ')}</span>
            <span className={styles.sub}>{theme}</span>
          </div>
        </div>

        <div className={styles.sheet}>
          <div className={styles.sheetHeader}>
            <span>Edit Widget</span>
            <span style={{ fontSize: 8, opacity: 0.6 }}>iOS / Android</span>
          </div>
          <div className={styles.sheetField}>
            <span className={styles.fieldLabel}>Theme (enum)</span>
            <div className={styles.chipRow}>
              {(['indigo', 'emerald', 'amber'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={styles.chip}
                  aria-pressed={theme === option}
                  onClick={() => {
                    setActiveField('theme')
                    setTheme(option)
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.sheetField}>
            <span className={styles.fieldLabel}>Tags (enumArray)</span>
            <div className={styles.chipRow}>
              {(['ios', 'android', 'widgets'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={styles.chip}
                  aria-pressed={tags.includes(option)}
                  onClick={() => toggleTag(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.sheetField}>
            <span className={styles.fieldLabel}>Workspace (entity)</span>
            {entityChoices.map((item) => (
              <button
                key={item.id}
                type="button"
                className={styles.entityOption}
                aria-pressed={workspaceId === item.id}
                onClick={() => {
                  setActiveField('workspace')
                  setWorkspaceId(item.id)
                }}
              >
                <span>
                  <strong style={{ display: 'block', fontSize: 9 }}>{item.title}</strong>
                  <span style={{ fontSize: 7.5, opacity: 0.7 }}>{item.subtitle}</span>
                </span>
                <span style={{ fontSize: 9 }}>{workspaceId === item.id ? '✓' : ''}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </DemoFigure>
  )
}

interface TodoRow {
  id: string
  title: string
  done: boolean
}

const initialTodos: ReadonlyArray<TodoRow> = [
  { id: '1', title: 'Ship iOS WidgetKit', done: true },
  { id: '2', title: 'Wire Android Glance', done: false },
]

export function WidgetInteractivityFigure() {
  const [items, setItems] = useState<ReadonlyArray<TodoRow>>(initialTodos)
  const [activeCode, setActiveCode] = useState<'toggle' | 'button' | 'link'>('toggle')
  const [eventBanner, setEventBanner] = useState('onAction: toggleItem ("1", true)')

  function toggleItem(id: string) {
    setActiveCode('toggle')
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        const next = item.done === false
        setEventBanner(`onAction: toggleItem ("${id}", ${String(next)})`)
        return { id: item.id, title: item.title, done: next }
      }),
    )
  }

  function addItem() {
    setActiveCode('button')
    setItems((prev) => {
      if (prev.length >= 3) {
        setEventBanner('onAction: addQuickTask (reset list)')
        return initialTodos
      }
      const nextId = String(prev.length + 1)
      setEventBanner(`onAction: addQuickTask (count=${prev.length + 1})`)
      return [...prev, { id: nextId, title: 'Test headless worker', done: false }]
    })
  }

  return (
    <DemoFigure
      file="Todos.widget.tsx"
      label="Interactive widget demonstrating Toggle checkboxes, Button actions, and deep Link routing"
      caption="Tap checkboxes, Add Task, or Open List to trigger in-place widget actions and deep links."
      code={
        <>
          <span>actions: {'{'}</span>
          <span data-active={activeCode === 'toggle'}>{'  '}<b>toggleItem</b>({'{'} payload, value {'}'}) {'{'}</span>
          <span data-active={activeCode === 'toggle'}>{'    '}Widgets.setData(<i>&apos;todos&apos;</i>, update(payload, value))</span>
          <span data-active={activeCode === 'toggle'}>{'  }'},</span>
          <span data-active={activeCode === 'button'}>{'  '}<b>addQuickTask</b>() {'{'}</span>
          <span data-active={activeCode === 'button'}>{'    '}Widgets.setData(<i>&apos;todos&apos;</i>, appendTask())</span>
          <span data-active={activeCode === 'button'}>{'  }'},</span>
          <span>{'},'}</span>
          <span>render(data) {'{'}</span>
          <span data-active={activeCode === 'toggle'}>{'  '}&lt;<b>Toggle</b> action=<i>&quot;toggleItem&quot;</i> style=<i>&quot;checkbox&quot;</i> /&gt;</span>
          <span data-active={activeCode === 'button'}>{'  '}&lt;<b>Button</b> action=<i>&quot;addQuickTask&quot;</i>&gt;+ Add&lt;/<b>Button</b>&gt;</span>
          <span data-active={activeCode === 'link'}>{'  '}&lt;<b>Link</b> url=<i>&quot;/todos&quot;</i>&gt;Open List&lt;/<b>Link</b>&gt;</span>
          <span>{'}'}</span>
        </>
      }
    >
      <div className={styles.wallpaper}>
        <div className={`${styles.widgetCard} ${styles.widgetLarge}`} style={{ background: 'linear-gradient(145deg, #1e1b4b, #312e81)' }}>
          <div className={styles.widgetRow}>
            <span className={styles.kicker} style={{ color: '#a5b4fc' }}>Interactive</span>
            <span className={`${styles.pill} ${styles.mono}`}>{items.filter((i) => i.done).length}/{items.length}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {items.map((item) => (
              <button key={item.id} type="button" className={styles.todoItem} onClick={() => toggleItem(item.id)}>
                <span className={styles.checkBox} data-checked={item.done}>{item.done ? '✓' : ''}</span>
                <span style={{ textDecoration: item.done ? 'line-through' : 'none', opacity: item.done ? 0.65 : 1 }}>
                  {item.title}
                </span>
              </button>
            ))}
          </div>
          <div className={styles.widgetRow}>
            <button type="button" className={styles.widgetBtn} style={{ flex: 1 }} onClick={addItem}>
              {items.length >= 3 ? 'Reset' : '+ Add Task'}
            </button>
            <button
              type="button"
              className={`${styles.widgetBtn} ${styles.widgetBtnSecondary}`}
              style={{ flex: 1 }}
              onClick={() => {
                setActiveCode('link')
                setEventBanner('Linking: myapp://todos')
              }}
            >
              Open /todos ↗
            </button>
          </div>
        </div>
        <div className={styles.toast}>{eventBanner}</div>
      </div>
    </DemoFigure>
  )
}

type ViewMode = 'Full Color' | 'Accented' | 'Lock Screen' | 'Material You'
type WallpaperSwatch = 'indigo' | 'sage' | 'terracotta'

const materialPalettes: Record<WallpaperSwatch, { surface: string; container: string; onContainer: string; tertiary: string; swatch: string }> = {
  indigo: { surface: '#1e1b4b', container: '#3730a3', onContainer: '#e0e7ff', tertiary: '#0ea5e9', swatch: '#6366f1' },
  sage: { surface: '#132a1e', container: '#1f4d36', onContainer: '#d1fae5', tertiary: '#84cc16', swatch: '#22c55e' },
  terracotta: { surface: '#311a12', container: '#6b2f1a', onContainer: '#ffedd5', tertiary: '#f59e0b', swatch: '#ea580c' },
}

export function WidgetViewsThemingFigure() {
  const [mode, setMode] = useState<ViewMode>('Full Color')
  const [locked, setLocked] = useState(true)
  const [swatch, setSwatch] = useState<WallpaperSwatch>('sage')

  const mat = materialPalettes[swatch]
  const accented = mode === 'Accented'

  let cardBackground: string
  let pillBackground: string
  let pillColor: string
  if (accented) {
    cardBackground = 'linear-gradient(145deg, #27272a, #18181b)'
    pillBackground = '#f9731633'
    pillColor = '#fb923c'
  } else if (mode === 'Material You') {
    cardBackground = mat.surface
    pillBackground = mat.container
    pillColor = mat.onContainer
  } else {
    cardBackground = 'linear-gradient(135deg, #0f172a, #1e1b4b)'
    pillBackground = '#38bdf826'
    pillColor = '#7dd3fc'
  }

  function barColor(index: number): string {
    if (accented) return '#fb923c'
    if (mode === 'Material You') return index % 2 === 0 ? mat.onContainer : mat.tertiary
    return index % 2 === 0 ? '#38bdf8' : '#818cf8'
  }

  return (
    <DemoFigure
      file="Visuals.widget.tsx"
      label="Interactive widget views and theming showcase covering fullColor, accented, Lock Screen, and Material You"
      caption="Switch rendering modes or Material You wallpaper palettes to inspect how views adapt natively."
      controls={<Choices label="Rendering mode" options={['Full Color', 'Accented', 'Lock Screen', 'Material You'] as const} value={mode} onChange={setMode} />}
      code={
        <>
          <span>&lt;<b>Column</b> background=<i>&quot;surface&quot;</i>&gt;</span>
          <span data-active={mode === 'Material You'}>{'  '}&lt;<b>Text</b> color=<i>&quot;onPrimaryContainer&quot;</i></span>
          <span data-active={mode === 'Material You'}>{'    '}background=<i>&quot;primaryContainer&quot;</i>&gt;</span>
          <span>{'    '}Dynamic Badge</span>
          <span>{'  '}&lt;/<b>Text</b>&gt;</span>
          <span data-active={mode === 'Full Color' || mode === 'Accented'}>{'  '}&lt;<b>Image</b> renderingModes={'{['}<i>&apos;fullColor&apos;</i>{']}'} /&gt;</span>
          <span data-active={mode === 'Accented'}>{'  '}&lt;<b>Chart</b> kind=<i>&quot;bar&quot;</i> <b>accentable</b> /&gt;</span>
          <span data-active={mode === 'Lock Screen'}>{'  '}&lt;<b>Text</b> <b>privacySensitive</b>&gt;PIN 4829&lt;/<b>Text</b>&gt;</span>
          <span>&lt;/<b>Column</b>&gt;</span>
        </>
      }
    >
      {mode === 'Lock Screen' ? (
        <div className={`${styles.wallpaper} ${styles.lockWallpaper}`}>
          <div className={styles.lockClock}>
            <span className={styles.lockDate}>Thu, Dec 10</span>
            <span className={styles.lockTime}>9:41</span>
          </div>
          <div className={styles.accessoryRow}>
            <div className={styles.accessoryCircular}>84%</div>
            <div className={styles.accessoryRect}>
              <div className={styles.kicker}>Vault PIN</div>
              <div className={`${styles.heading} ${styles.mono}`} style={{ marginTop: 2 }}>
                {locked ? <span className={styles.redacted}>4829</span> : '4829'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className={styles.widgetBtn}
            style={{ marginTop: 'auto', background: '#ffffff24' }}
            onClick={() => setLocked((prev) => prev === false)}
          >
            {locked ? 'Unlock to reveal privacySensitive' : 'Lock device to redact'}
          </button>
        </div>
      ) : (
        <div className={styles.wallpaper}>
          <div
            className={`${styles.widgetCard} ${styles.widgetLarge}`}
            style={{ background: cardBackground }}
          >
            <div className={styles.widgetRow}>
              <span
                className={styles.pill}
                style={{ background: pillBackground, color: pillColor }}
              >
                {mode === 'Material You' ? 'primaryContainer' : mode}
              </span>
              {mode === 'Full Color' && (
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    background: 'linear-gradient(135deg, #f43f5e, #fb923c)',
                    border: '1.5px solid #38bdf8',
                  }}
                  title="Visible only in fullColor renderingMode"
                />
              )}
            </div>
            <div>
              <div className={styles.heading} style={{ color: accented ? '#fb923c' : '#f8fafc' }}>
                Visuals &amp; Charts
              </div>
              <div className={styles.sub}>
                {accented ? 'Image hidden via renderingModes' : 'Shapes, gauges & dynamic tokens'}
              </div>
            </div>
            <div className={styles.bars}>
              {[42, 78, 56, 94, 68].map((pct, index) => (
                <span
                  key={index}
                  className={styles.bar}
                  style={{
                    height: `${pct}%`,
                    background: barColor(index),
                  }}
                />
              ))}
            </div>
            {mode === 'Material You' && (
              <div className={styles.widgetRow} style={{ paddingTop: 4 }}>
                <span className={styles.sub}>Wallpaper:</span>
                <div className={styles.swatchRow}>
                  {(['sage', 'terracotta', 'indigo'] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-label={`Use ${item} wallpaper`}
                      aria-pressed={swatch === item}
                      className={styles.swatch}
                      style={{ background: materialPalettes[item].swatch }}
                      onClick={() => setSwatch(item)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </DemoFigure>
  )
}

type ActivitySurface = 'Lock Screen' | 'Dynamic Island' | 'Android Live Update'

export function LiveActivityFigure() {
  const [surface, setSurface] = useState<ActivitySurface>('Lock Screen')
  const [expanded, setExpanded] = useState(false)
  const [step, setStep] = useState(2)
  const [logged, setLogged] = useState(0)
  const [autoplay, setAutoplay] = useState(true)
  const figure = useRef<HTMLElement>(null)

  useEffect(() => {
    const element = figure.current
    if (autoplay === false || element === null) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return

    let timerA: number
    let timerB: number
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting !== true) return
      observer.disconnect()
      timerA = window.setTimeout(() => {
        setSurface('Dynamic Island')
        setExpanded(true)
      }, 1400)
      timerB = window.setTimeout(() => {
        setExpanded(false)
        setSurface('Lock Screen')
      }, 3800)
    }, { threshold: 0.4 })
    observer.observe(element)
    return () => {
      observer.disconnect()
      window.clearTimeout(timerA)
      window.clearTimeout(timerB)
    }
  }, [autoplay])

  const pct = Math.round((step / 5) * 100)

  function logStep() {
    setAutoplay(false)
    setLogged((prev) => prev + 1)
    setStep((prev) => (prev >= 5 ? 1 : prev + 1))
  }

  return (
    <DemoFigure
      ref={figure}
      file="Focus.activity.tsx"
      label="Interactive Live Activity showing iOS Lock Screen, Dynamic Island, and Android Live Updates"
      caption="Tap Log on the Lock Screen or Android notification, or tap the Dynamic Island pill to expand it."
      onFocusCapture={() => setAutoplay(false)}
      onPointerDownCapture={() => setAutoplay(false)}
      controls={
        <Choices
          label="Activity surface"
          options={['Lock Screen', 'Dynamic Island', 'Android Live Update'] as const}
          value={surface}
          onChange={(next) => {
            setAutoplay(false)
            setSurface(next)
          }}
        />
      }
      code={
        <>
          <span><b>defineLiveActivity</b>({'{'}</span>
          <span>{'  '}kind: <i>&apos;example-focus&apos;</i>,</span>
          <span data-active={logged > 0}>{'  '}actions: {'{'} <b>toggleFocusNote</b>() {'{ ... }'} {'}'},</span>
          <span>{'  '}render(attrs, state) {'{'}</span>
          <span>{'    '}return {'{'}</span>
          <span data-active={surface === 'Lock Screen'}>{'      '}systemActionForegroundColor: <i>&apos;#38BDF8&apos;</i>,</span>
          <span data-active={surface === 'Lock Screen' || surface === 'Android Live Update'}>{'      '}lockScreen: &lt;<b>Button</b> action=<i>&quot;toggleFocusNote&quot;</i>&gt;Log&lt;/<b>Button</b>&gt;,</span>
          <span data-active={surface === 'Dynamic Island' && expanded === false}>{'      '}compact: {'{'} leading: &lt;<b>Icon</b> /&gt;, trailing: &lt;<b>DateText</b> /&gt; {'}'},</span>
          <span data-active={surface === 'Dynamic Island' && expanded}>{'      '}expanded: {'{'} bottom: &lt;<b>ProgressBar</b> value={'{'}{step}{'}'} /&gt; {'}'},</span>
          <span>{'    }'}</span>
          <span>{'  }'}</span>
          <span>{'}'})</span>
        </>
      }
    >
      {surface === 'Android Live Update' ? (
        <div className={`${styles.wallpaper} ${styles.androidWallpaper}`}>
          <div className={styles.kicker} style={{ opacity: 0.7 }}>Notification Shade · ProgressStyle</div>
          <div className={styles.androidNotif}>
            <div className={styles.widgetRow}>
              <span className={styles.heading}>Deep Work Focus</span>
              <span className={`${styles.sub} ${styles.mono}`} style={{ color: '#38bdf8' }}>{pct}%</span>
            </div>
            <div className={styles.sub}>Step {step} of 5 · Ongoing Live Update</div>
            <div className={styles.progressTrack}>
              <div className={styles.progressFill} style={{ width: `${pct}%` }} />
            </div>
            <button type="button" className={styles.notifAction} onClick={logStep}>
              Log ({logged})
            </button>
          </div>
          {logged > 0 && (
            <div className={styles.toast}>NitroLiveUpdateActionReceiver -&gt; step {step}</div>
          )}
        </div>
      ) : (
        <div className={`${styles.wallpaper} ${styles.lockWallpaper}`}>
          {surface === 'Dynamic Island' ? (
            <button
              type="button"
              className={`${styles.island} ${expanded ? styles.islandExpanded : styles.islandCompact}`}
              onClick={() => {
                setAutoplay(false)
                setExpanded((prev) => prev === false)
              }}
            >
              <div className={styles.widgetRow}>
                <span style={{ color: '#38bdf8', fontWeight: 700 }}>⚡</span>
                {expanded && <span className={styles.heading}>Deep Work</span>}
                <span className={styles.mono} style={{ color: '#38bdf8', fontSize: 9 }}>
                  {step}/5
                </span>
              </div>
              {expanded && (
                <>
                  <div className={styles.progressTrack}>
                    <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                  </div>
                  <div className={styles.sub}>Tap pill to collapse Dynamic Island</div>
                </>
              )}
            </button>
          ) : (
            <div className={styles.lockClock}>
              <span className={styles.lockDate}>Thu, Dec 10</span>
              <span className={styles.lockTime}>9:41</span>
            </div>
          )}

          {surface === 'Lock Screen' && (
            <div className={`${styles.widgetCard} ${styles.widgetMedium}`} style={{ marginTop: 'auto', minHeight: 88 }}>
              <div className={styles.widgetRow}>
                <span className={styles.heading}>Deep Work Focus</span>
                <span className={`${styles.sub} ${styles.mono}`} style={{ color: '#38bdf8' }}>12:40</span>
              </div>
              <div className={styles.widgetRow}>
                <span className={styles.sub}>Step {step} of 5 {logged > 0 ? `· Logged ${logged}x` : ''}</span>
                <button
                  type="button"
                  className={styles.notifAction}
                  onClick={logStep}
                >
                  Log
                </button>
              </div>
              <div className={styles.progressTrack}>
                <div className={styles.progressFill} style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </div>
      )}
    </DemoFigure>
  )
}

type ControlPlatform = 'iOS Control Center' | 'Android Quick Settings'

export function ControlsTileFigure() {
  const [platform, setPlatform] = useState<ControlPlatform>('iOS Control Center')
  const [taps, setTaps] = useState(0)
  const [step, setStep] = useState<1 | 5>(1)
  const [quiet, setQuiet] = useState(false)
  const [focusLine, setFocusLine] = useState<'pulse' | 'quiet' | 'config'>('pulse')

  return (
    <DemoFigure
      file="Pulse.control.ts"
      label="Interactive Control Center and Android Quick Settings Tile demo"
      caption="Tap Nitro Pulse or Quiet Mode, or toggle the step parameter to configure the control."
      controls={<Choices label="Control surface" options={['iOS Control Center', 'Android Quick Settings'] as const} value={platform} onChange={setPlatform} />}
      code={
        <>
          <span><b>defineControl</b>({'{'}</span>
          <span>{'  '}kind: <i>&apos;example-pulse&apos;</i>, type: <i>&apos;button&apos;</i>,</span>
          <span data-active={focusLine === 'config'}>{'  '}promptsForUserConfiguration: <b>true</b>,</span>
          <span>{'  '}push: <b>true</b>,</span>
          <span data-active={focusLine === 'config'}>{'  '}parameters: [{'{'} name: <i>&apos;step&apos;</i>, default: {step} {'}'}],</span>
          <span data-active={focusLine === 'pulse'}>{'  '}state({'{'} configuration {'}'}) {'{'}</span>
          <span data-active={focusLine === 'pulse'}>{'    '}return {'{'} title: <i>`Pulse (${taps})`</i>, status: <i>`+${step}`</i> {'}'}</span>
          <span>{'  }'},</span>
          <span data-active={focusLine === 'quiet'}>{'  '}perform(isOn) {'{'} Widgets.setData(<i>&apos;quiet&apos;</i>, {String(quiet)}) {'}'}</span>
          <span>{'}'})</span>
        </>
      }
    >
      <div className={`${styles.wallpaper} ${styles.controlWallpaper}`}>
        <div className={styles.widgetRow}>
          <span className={styles.kicker}>
            {platform === 'iOS Control Center' ? 'Control Center' : 'Quick Settings'}
          </span>
          <button
            type="button"
            className={styles.chip}
            style={{ color: '#e2e8f0', borderColor: '#ffffff33' }}
            onClick={() => {
              setFocusLine('config')
              setStep((prev) => (prev === 1 ? 5 : 1))
            }}
          >
            Step: +{step}
          </button>
        </div>

        <div className={styles.controlGrid}>
          <button
            type="button"
            className={platform === 'iOS Control Center' ? `${styles.controlTile} ${styles.controlTilePulse}` : styles.qsTile}
            data-on={platform === 'Android Quick Settings' && taps > 0}
            onClick={() => {
              setFocusLine('pulse')
              setTaps((prev) => prev + step)
            }}
          >
            <span style={{ fontSize: 14 }}>⚡</span>
            <span>
              <strong style={{ display: 'block', fontSize: 9.5 }}>Pulse ({taps})</strong>
              <span style={{ fontSize: 8, opacity: 0.78 }}>+{step} per tap</span>
            </span>
          </button>

          <button
            type="button"
            className={platform === 'iOS Control Center' ? styles.controlTile : styles.qsTile}
            data-on={quiet}
            onClick={() => {
              setFocusLine('quiet')
              setQuiet((prev) => prev === false)
            }}
          >
            <span style={{ fontSize: 14 }}>{quiet ? '🌙' : '☀️'}</span>
            <span>
              <strong style={{ display: 'block', fontSize: 9.5 }}>Quiet Mode</strong>
              <span style={{ fontSize: 8, opacity: 0.82 }}>{quiet ? 'Silenced' : 'Active'}</span>
            </span>
          </button>
        </div>

        <div className={styles.toast}>
          {platform === 'iOS Control Center'
            ? `ControlPushHandler: active · step=${step}`
            : `NitroTileService: live update · step=${step}`}
        </div>
      </div>
    </DemoFigure>
  )
}

export function AndroidWidgetsFigure() {
  const [seconds, setSeconds] = useState(595)
  const [enabled, setEnabled] = useState(false)
  const [workerPhase, setWorkerPhase] = useState<'idle' | 'booting' | 'done'>('idle')
  const [pinning, setPinning] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => {
      setSeconds((prev) => (prev <= 1 ? 600 : prev - 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  const mins = String(Math.floor(seconds / 60)).padStart(2, '0')
  const secs = String(seconds % 60).padStart(2, '0')

  function triggerHeadlessToggle() {
    setPinning(false)
    setWorkerPhase('booting')
    window.setTimeout(() => {
      setEnabled((prev) => prev === false)
      setWorkerPhase('done')
    }, 380)
  }

  let workerStatus: string
  if (workerPhase === 'booting') workerStatus = 'NitroWidgetWorker booting Hermes...'
  else if (workerPhase === 'done') workerStatus = `Redrawn headlessly (${enabled ? 'ON' : 'OFF'})`
  else workerStatus = 'Tap ON/OFF to test cold refresh'

  return (
    <DemoFigure
      file="src/index.tsx"
      label="Interactive Android Jetpack Glance demo with live Chronometer, headless WorkManager, and widget pinning"
      caption="Toggle the widget while the app is force-stopped, or test Widgets.requestPin()."
      code={
        <>
          <span data-active={workerPhase === 'idle' && pinning === false}><b>Widgets.register</b>(exampleWidgets, {'{'}</span>
          <span>{'  '}scheme: <i>&apos;myapp&apos;</i>,</span>
          <span>{'  '}controls: [pulseControl, quietModeControl],</span>
          <span>{'  '}activities: [focusActivity],</span>
          <span>{'}'})</span>
          <span>{' '}</span>
          <span data-active={pinning}>await <b>Widgets.requestPin</b>(<i>&apos;example-visuals&apos;</i>)</span>
          <span data-active={pinning}>await <b>Widgets.updatePreview</b>(<i>&apos;example-visuals&apos;</i>)</span>
          <span>{' '}</span>
          <span data-active={workerPhase !== 'idle'}>{'// Cold tap -> NitroWidgetWorker boots Hermes'}</span>
          <span data-active={workerPhase !== 'idle'}>{'// + StorageModule (MMKV) + Material Symbols'}</span>
        </>
      }
    >
      <div className={`${styles.wallpaper} ${styles.androidWallpaper}`}>
        <div className={`${styles.widgetCard} ${styles.widgetMedium}`} style={{ minHeight: 62 }}>
          <div className={styles.widgetRow}>
            <span className={styles.kicker} style={{ color: '#38bdf8' }}>Chronometer</span>
            <span className={`${styles.heading} ${styles.mono}`} style={{ color: '#34d399' }}>
              {mins}:{secs}
            </span>
          </div>
          <div className={styles.widgetRow}>
            <span className={styles.sub}>Glance RemoteViews · Live tick</span>
            <button
              type="button"
              className={styles.widgetBtn}
              style={{ background: enabled ? '#059669' : '#312e81', padding: '4px 9px' }}
              onClick={triggerHeadlessToggle}
            >
              {enabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className={styles.workerLog}>
          <div>PID: {workerPhase === 'idle' ? 'dead (force-stopped)' : 'headless WorkManager'}</div>
          <div>
            State: <strong>{workerStatus}</strong>
          </div>
        </div>

        {pinning ? (
          <div className={styles.sheet} style={{ marginTop: 'auto' }}>
            <div className={styles.sheetHeader}>
              <span>Add to Home screen</span>
              <span style={{ fontSize: 8, opacity: 0.6 }}>API 35 preview</span>
            </div>
            <div className={styles.sub} style={{ opacity: 0.85 }}>
              EXTRA_APPWIDGET_PREVIEW rendered live from Glance.
            </div>
            <button type="button" className={styles.widgetBtn} onClick={() => setPinning(false)}>
              Add automatically
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={styles.widgetBtn}
            style={{ marginTop: 'auto', background: '#0284c7' }}
            onClick={() => setPinning(true)}
          >
            Pin Widget (requestPin)
          </button>
        )}
      </div>
    </DemoFigure>
  )
}
