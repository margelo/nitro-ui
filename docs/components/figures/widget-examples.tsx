'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Choices } from './component-example'
import { DemoFigure } from './demo-figure'
import styles from './widget-examples.module.css'

type GlyphName =
  | 'bolt' | 'sun' | 'moon' | 'check' | 'plus' | 'arrow' | 'lock' | 'unlock' | 'shield' | 'grid'
  | 'calendar' | 'search' | 'wifi' | 'bluetooth' | 'flashlight' | 'timer' | 'notes' | 'photo' | 'compass' | 'book'

// SF Symbol and Material Symbol stand-ins, drawn on a 24 point grid.
const glyphs: Record<GlyphName, ReactNode> = {
  bolt: <path d="M13.5 2 5 13.5h6.5L10.5 22 19 10.5h-6.5l1-8.5Z" fill="currentColor" stroke="none" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M2.5 12h2M19.5 12h2M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>,
  moon: <path d="M20 14.6A8 8 0 0 1 9.4 4a8.5 8.5 0 1 0 10.6 10.6Z" fill="currentColor" stroke="none" />,
  check: <path d="m5.5 12.5 4 4 9-9.5" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  arrow: <path d="M7.5 16.5 16.5 7.5M9 7.5h7.5V15" />,
  lock: <><rect x="5" y="10.5" width="14" height="10.5" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  unlock: <><rect x="5" y="10.5" width="14" height="10.5" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.8-1.2" /></>,
  shield: <><path d="M12 3 5 6v5.5c0 4.2 3 7.6 7 9.5 4-1.9 7-5.3 7-9.5V6l-7-3Z" /><path d="m12.8 7.5-2.8 4.5h4l-2.8 4.5" /></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="1.8" /><rect x="13" y="4" width="7" height="7" rx="1.8" /><rect x="4" y="13" width="7" height="7" rx="1.8" /><rect x="13" y="13" width="7" height="7" rx="1.8" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15.5" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  search: <><circle cx="11" cy="11" r="6" /><path d="m19.5 19.5-4-4" /></>,
  wifi: <><path d="M3 9.5a13.5 13.5 0 0 1 18 0M6 13a9 9 0 0 1 12 0M9 16.4a4.4 4.4 0 0 1 6 0" /><circle cx="12" cy="19.5" r="1.2" fill="currentColor" stroke="none" /></>,
  bluetooth: <path d="m7 7.5 10 9-5 4.5v-18l5 4.5-10 9" />,
  flashlight: <><path d="M8 3h8v4.5l-2 3V21h-4V10.5l-2-3V3Z" /><path d="M12 13.5v2" /></>,
  timer: <><circle cx="12" cy="13.5" r="7.5" /><path d="M12 10v3.5l2.5 2M10 2.5h4" /></>,
  notes: <path d="M7 8h10M7 12h10M7 16h6" />,
  photo: <><path d="m3.5 18 5.5-6.5 4 4.5 3-3 4.5 5" /><circle cx="16" cy="7.5" r="2" /></>,
  compass: <><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z" fill="currentColor" /></>,
  book: <><path d="M5 5.5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2v-15Z" /><path d="M5 20.5a2 2 0 0 1 2-2h12" /></>,
}

function Glyph({ name, size = 12 }: { name: GlyphName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {glyphs[name]}
    </svg>
  )
}

// A warm coastal photo for the views figure, so it needs no image request.
function CoastPhoto() {
  const id = useId()
  const sky = `${id}-sky`
  return (
    <svg aria-hidden="true" focusable="false" width="100%" height="100%" viewBox="0 0 160 64" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6dcc0" />
          <stop offset="1" stopColor="#efbf94" />
        </linearGradient>
      </defs>
      <rect width="160" height="64" fill={`url(#${sky})`} />
      <circle cx="117" cy="25" r="9" fill="#e48a45" />
      <path d="M0 38 28 25l22 8 27-14 33 16 20-6 30 9v26H0Z" fill="#c97a4c" opacity=".55" />
      <path d="M0 44 24 35l26 7 30-12 28 13 22-5 30 8v18H0Z" fill="#b8410c" />
      <path d="M0 49h160v7H0Z" fill="#265876" />
      <path d="M10 52.5h20M56 52h28M112 53h24" stroke="#f6e6d4" strokeOpacity=".65" strokeLinecap="round" />
      <path d="M0 56c30-4 54-3 80 0s56 4 80-1v9H0Z" fill="#3b2720" />
    </svg>
  )
}

// The open 270 degree arc of a circular Lock Screen gauge.
function GaugeRing({ value }: { value: number }) {
  const arc = 2 * Math.PI * 14 * 0.75
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 36 36" className={styles.gaugeRing}>
      <circle cx="18" cy="18" r="14" strokeDasharray={`${arc} 100`} transform="rotate(135 18 18)" className={styles.gaugeTrack} />
      <circle cx="18" cy="18" r="14" strokeDasharray={`${(arc * value) / 100} 100`} transform="rotate(135 18 18)" className={styles.gaugeValue} />
    </svg>
  )
}

function LockClock() {
  return (
    <div className={styles.lockClock} aria-hidden="true">
      <span>Thursday, December 10</span>
      <strong>9:41</strong>
    </div>
  )
}

function Progress({ value, total }: { value: number; total: number }) {
  return (
    <span className={styles.progress} aria-hidden="true">
      <span style={{ width: `${(value / total) * 100}%` }} />
    </span>
  )
}

type WidgetFamily = 'small' | 'medium' | 'large'

const homeApps = [
  { name: 'Notes', glyph: 'notes', tone: 'ochre' },
  { name: 'Calendar', glyph: 'calendar', tone: 'paper' },
  { name: 'Photos', glyph: 'photo', tone: 'sage' },
  { name: 'NitroUI', glyph: 'bolt', tone: 'espresso' },
  { name: 'Maps', glyph: 'compass', tone: 'coast' },
  { name: 'Books', glyph: 'book', tone: 'clay' },
  { name: 'Clock', glyph: 'timer', tone: 'stone' },
  { name: 'Weather', glyph: 'sun', tone: 'sand' },
] as const satisfies ReadonlyArray<{ name: string; glyph: GlyphName; tone: string }>

const agenda = [
  { time: '11:30', title: 'Widgets review', tone: 'clay' },
  { time: '14:00', title: 'Release cut', tone: 'sage' },
  { time: '17:30', title: 'Coast walk', tone: 'ochre' },
] as const

function NextEventWidget({ family }: { family: WidgetFamily }) {
  const now = (
    <div className={styles.eventNow}>
      {family !== 'large' && <span className={styles.eventDay}>Thursday</span>}
      <strong className={styles.eventTitle}>Team standup</strong>
      <span className={styles.eventWhen}>in 15 min</span>
    </div>
  )

  let body: ReactNode
  if (family === 'small') {
    body = now
  } else if (family === 'medium') {
    body = (
      <>
        {now}
        <ul className={styles.eventLater}>
          {agenda.slice(0, 2).map(item => (
            <li key={item.time}><span>{item.time}</span>{item.title}</li>
          ))}
        </ul>
      </>
    )
  } else {
    body = (
      <>
        <header className={styles.eventHeader}>
          <strong>10</strong>
          <span>Thursday<br />December</span>
          <Glyph name="calendar" size={14} />
        </header>
        {now}
        <ul className={styles.agenda}>
          {agenda.map(item => (
            <li key={item.time} data-tone={item.tone}><span>{item.title}</span><time>{item.time}</time></li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <article key={family} className={styles.eventWidget} data-family={family} aria-label={`Next event widget, ${family}`}>
      {body}
    </article>
  )
}

export function HomeScreenWidgetFigure() {
  const [family, setFamily] = useState<WidgetFamily>('medium')
  const apps = family === 'large' ? homeApps.slice(0, 4) : homeApps

  return (
    <DemoFigure
      file="NextEvent.widget.tsx"
      label="Interactive Home Screen widget showing small, medium, and large layouts"
      caption="Switch widget sizes to see how a single defineWidget adapts across families."
      stageClassName={styles.homeStage}
      controls={<Choices label="Widget family" options={['small', 'medium', 'large'] as const} value={family} onChange={setFamily} />}
      code={
        <>
          <span><b>defineWidget</b>({'{'}</span>
          <span data-active={true}>{'  '}families: [<i>&apos;small&apos;</i>, <i>&apos;medium&apos;</i>, <i>&apos;large&apos;</i>],</span>
          <span>{'  '}backgroundGradient: {'{'}</span>
          <span>{'    '}colors: [<i>&apos;#3B2720&apos;</i>, <i>&apos;#6B3018&apos;</i>],</span>
          <span>{'  '}{'}'},</span>
          <span data-active={true}>{'  '}render({'{'} title, start {'}'}, {'{'} family {'}'}) {'{'}</span>
          <span>{'    '}return &lt;<b>Column</b> spacing={'{4}'}&gt;</span>
          <span>{'      '}&lt;<b>Text</b> variant=<i>&quot;headline&quot;</i>&gt;{'{title}'}&lt;/<b>Text</b>&gt;</span>
          <span>{'      '}&lt;<b>DateText</b> date={'{start}'} format=<i>&quot;relative&quot;</i> /&gt;</span>
          <span data-active={family !== 'small'}>{'      '}{'{'}family !== <i>&apos;small&apos;</i> &amp;&amp; &lt;<b>Later</b> /&gt;{'}'}</span>
          <span>{'    '}&lt;/<b>Column</b>&gt;</span>
          <span>{'  '}{'}'},</span>
          <span>{'}'})</span>
        </>
      }
    >
      <div className={`${styles.surface} ${styles.linen}`}>
        <div className={styles.homeGrid}>
          <NextEventWidget family={family} />
          {apps.map(app => (
            <span key={app.name} className={styles.appIcon} data-tone={app.tone} aria-hidden="true">
              <Glyph name={app.glyph} size={16} />
            </span>
          ))}
        </div>
        <span className={styles.searchPill} aria-hidden="true"><Glyph name="search" size={9} />Search</span>
      </div>
    </DemoFigure>
  )
}

const configThemes = [
  { value: 'clay', title: 'Clay' },
  { value: 'forest', title: 'Forest' },
  { value: 'coast', title: 'Coast' },
] as const
type ConfigTheme = typeof configThemes[number]['value']

const configTags = [
  { value: 'ios', title: 'iOS' },
  { value: 'android', title: 'Android' },
  { value: 'widgets', title: 'Widgets' },
] as const
type ConfigTag = typeof configTags[number]['value']

const workspaces = [
  { id: 'ws-core', title: 'Nitro Core Team', subtitle: 'Pro Plan · 12 members', tier: 'Pro', glyph: 'shield' },
  { id: 'ws-mobile', title: 'Mobile Widgets', subtitle: 'Enterprise · 28 members', tier: 'Enterprise', glyph: 'grid' },
] as const
type WorkspaceId = typeof workspaces[number]['id']

type ConfigField = 'theme' | 'tags' | 'workspace'

export function WidgetConfigurationFigure() {
  const [theme, setTheme] = useState<ConfigTheme>('clay')
  const [tags, setTags] = useState<ReadonlyArray<ConfigTag>>(['ios', 'android'])
  const [workspaceId, setWorkspaceId] = useState<WorkspaceId>('ws-core')
  const [activeField, setActiveField] = useState<ConfigField>('theme')

  const workspace = workspaces.find(item => item.id === workspaceId) ?? workspaces[0]
  const themeTitle = configThemes.find(item => item.value === theme)?.title ?? theme
  const tagTitles = configTags.filter(item => tags.includes(item.value)).map(item => item.title)

  function toggleTag(tag: ConfigTag) {
    setActiveField('tags')
    if (tags.includes(tag) === false) {
      setTags([...tags, tag])
    } else if (tags.length > 1) {
      setTags(tags.filter(item => item !== tag))
    }
  }

  return (
    <DemoFigure
      file="Sprint.widget.tsx"
      label="Interactive widget configuration preview with enum, enumArray, and entity parameters"
      caption="Change the parameters in the Edit Widget sheet to update context.configuration live."
      stageClassName={styles.homeStage}
      code={
        <>
          <span>parameters: [</span>
          <span data-active={activeField === 'theme'}>{'  '}{'{'} name: <i>&apos;theme&apos;</i>, type: <i>&apos;enum&apos;</i>,</span>
          <span data-active={activeField === 'theme'}>{'    '}options: themes, default: <i>&apos;clay&apos;</i> {'}'},</span>
          <span data-active={activeField === 'tags'}>{'  '}{'{'} name: <i>&apos;tags&apos;</i>, type: <i>&apos;enumArray&apos;</i>,</span>
          <span data-active={activeField === 'tags'}>{'    '}options: platforms, default: [<i>&apos;ios&apos;</i>] {'}'},</span>
          <span data-active={activeField === 'workspace'}>{'  '}{'{'} name: <i>&apos;workspace&apos;</i>, type: <i>&apos;entity&apos;</i> {'}'},</span>
          <span>] <b>as const</b>,</span>
          <span>render(_data, {'{'} configuration {'}'}) {'{'}</span>
          <span data-active={activeField === 'theme'} className={styles.codeComment}>{'  '}{'// theme: '}&apos;{theme}&apos;</span>
          <span data-active={activeField === 'tags'} className={styles.codeComment}>{'  '}{'// tags: ['}{tags.map(tag => `'${tag}'`).join(', ')}]</span>
          <span data-active={activeField === 'workspace'} className={styles.codeComment}>{'  '}{'// workspace?.title: '}&apos;{workspace.title}&apos;</span>
          <span>{'  '}return &lt;<b>Sprint</b> {'{...configuration}'} /&gt;</span>
          <span>{'}'}</span>
        </>
      }
    >
      <div className={`${styles.surface} ${styles.linen}`}>
        <article className={styles.sprintWidget} data-theme={theme} aria-label="Sprint widget">
          <div className={styles.sprintTop}>
            <span className={styles.sprintIcon}><Glyph name={workspace.glyph} size={13} /></span>
            <span className={styles.sprintTier}>{workspace.tier}</span>
          </div>
          <strong className={styles.sprintTitle}>{workspace.title}</strong>
          <span className={styles.sprintMeta}>{tagTitles.join(' · ')}<span>{themeTitle}</span></span>
        </article>

        <section className={styles.editSheet} aria-label="Edit Widget">
          <header className={styles.editHeader}>Edit Widget</header>
          <div className={styles.editRow}>
            <span className={styles.editLabel}>Theme</span>
            <div className={styles.themeSwatches} role="group" aria-label="Theme">
              {configThemes.map(option => (
                <button
                  key={option.value}
                  type="button"
                  data-theme={option.value}
                  aria-label={option.title}
                  aria-pressed={theme === option.value}
                  onClick={() => {
                    setActiveField('theme')
                    setTheme(option.value)
                  }}
                />
              ))}
            </div>
          </div>
          <div className={styles.editField}>
            <span className={styles.editLabel}>Tags</span>
            <div className={styles.tagChips} role="group" aria-label="Tags">
              {configTags.map(option => {
                const selected = tags.includes(option.value)
                return (
                  <button key={option.value} type="button" aria-pressed={selected} onClick={() => toggleTag(option.value)}>
                    {selected && <Glyph name="check" size={9} />}
                    {option.title}
                  </button>
                )
              })}
            </div>
          </div>
          <div className={styles.editField}>
            <span className={styles.editLabel}>Workspace</span>
            <div role="group" aria-label="Workspace" className={styles.entityList}>
              {workspaces.map(item => {
                const selected = workspaceId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={styles.entityRow}
                    aria-pressed={selected}
                    onClick={() => {
                      setActiveField('workspace')
                      setWorkspaceId(item.id)
                    }}
                  >
                    <span className={styles.entityIcon}><Glyph name={item.glyph} size={12} /></span>
                    <span className={styles.entityText}>
                      <strong>{item.title}</strong>
                      <small>{item.subtitle}</small>
                    </span>
                    <span className={styles.entityCheck}>{selected && <Glyph name="check" size={12} />}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>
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
  { id: '1', title: 'Ship iOS widgets', done: true },
  { id: '2', title: 'Wire Android Glance', done: false },
]

const quickTasks = ['Test headless worker', 'Update previews'] as const

type TodoAction = 'toggle' | 'button' | 'link'

export function WidgetInteractivityFigure() {
  const [items, setItems] = useState<ReadonlyArray<TodoRow>>(initialTodos)
  const [action, setAction] = useState<TodoAction>('toggle')
  const [readout, setReadout] = useState('Tap a task to run toggleItem')

  const full = items.length >= initialTodos.length + quickTasks.length
  const doneCount = items.filter(item => item.done).length

  function toggleItem(item: TodoRow) {
    const done = item.done === false
    setAction('toggle')
    setItems(items.map(row => (row.id === item.id ? { id: row.id, title: row.title, done: done } : row)))
    setReadout(`toggleItem · payload "${item.id}" · value ${String(done)}`)
  }

  function addQuickTask() {
    setAction('button')
    const title = quickTasks[items.length - initialTodos.length]
    if (full || title === undefined) {
      setItems(initialTodos)
      setReadout('addQuickTask · list reset')
      return
    }
    const id = String(items.length + 1)
    setItems([...items, { id: id, title: title, done: false }])
    setReadout(`addQuickTask · ${items.length + 1} tasks`)
  }

  return (
    <DemoFigure
      file="Todos.widget.tsx"
      label="Interactive widget demonstrating Toggle checkboxes, Button actions, and deep Link routing"
      caption="Check off tasks, add one, or open the list to see which action or deep link runs."
      stageClassName={styles.homeStage}
      code={
        <>
          <span>actions: {'{'}</span>
          <span data-active={action === 'toggle'}>{'  '}<b>toggleItem</b>({'{'} payload, value {'}'}) {'{'}</span>
          <span data-active={action === 'toggle'}>{'    '}Widgets.setData(<i>&apos;todos&apos;</i>, set(payload, value))</span>
          <span>{'  '}{'}'},</span>
          <span data-active={action === 'button'}>{'  '}<b>addQuickTask</b>() {'{'}</span>
          <span data-active={action === 'button'}>{'    '}Widgets.setData(<i>&apos;todos&apos;</i>, appendTask())</span>
          <span>{'  '}{'}'},</span>
          <span>{'},'}</span>
          <span className={styles.codeComment}>{'// render(data)'}</span>
          <span data-active={action === 'toggle'}>&lt;<b>Toggle</b> action=<i>&quot;toggleItem&quot;</i> payload={'{item.id}'}</span>
          <span data-active={action === 'toggle'}>{'  '}isOn={'{item.done}'} style=<i>&quot;checkbox&quot;</i> /&gt;</span>
          <span data-active={action === 'button'}>&lt;<b>Button</b> action=<i>&quot;addQuickTask&quot;</i>&gt;Add task&lt;/<b>Button</b>&gt;</span>
          <span data-active={action === 'link'}>&lt;<b>Link</b> url=<i>&quot;/todos&quot;</i>&gt;Open list&lt;/<b>Link</b>&gt;</span>
        </>
      }
    >
      <div className={`${styles.surface} ${styles.linen}`}>
        <article className={styles.todoWidget} aria-label="Todos widget">
          <header className={styles.todoHeader}>
            <strong>Todos</strong>
            <span>{doneCount} of {items.length} done</span>
          </header>
          <ul className={styles.todoList}>
            {items.map(item => (
              <li key={item.id}>
                <button type="button" role="checkbox" aria-checked={item.done} className={styles.todoRow} onClick={() => toggleItem(item)}>
                  <span className={styles.todoCheck}>{item.done && <Glyph name="check" size={10} />}</span>
                  <span className={styles.todoTitle}>{item.title}</span>
                </button>
              </li>
            ))}
          </ul>
          <footer className={styles.todoActions}>
            <button type="button" className={styles.todoAdd} onClick={addQuickTask}>
              <Glyph name="plus" size={11} />
              {full ? 'Reset' : 'Add task'}
            </button>
            <button
              type="button"
              className={styles.todoLink}
              onClick={() => {
                setAction('link')
                setReadout('Opens myapp://todos')
              }}
            >
              Open list
              <Glyph name="arrow" size={11} />
            </button>
          </footer>
        </article>
        <output className={styles.readout} aria-live="polite">
          <span>Last action</span>
          {readout}
        </output>
      </div>
    </DemoFigure>
  )
}

type ViewMode = 'Full Color' | 'Accented' | 'Lock Screen' | 'Material You'

const materialPalettes = [
  { value: 'sage', title: 'Sage' },
  { value: 'clay', title: 'Terracotta' },
  { value: 'coast', title: 'Coastal' },
] as const
type MaterialPalette = typeof materialPalettes[number]['value']

const weekBars = [42, 64, 50, 88, 70, 58, 76] as const

function viewsStageClass(mode: ViewMode, palette: MaterialPalette): string {
  if (mode === 'Full Color') return styles.homeStage
  if (mode === 'Accented') return styles.tintStage
  if (mode === 'Lock Screen') return styles.lockStage
  if (palette === 'sage') return styles.sageStage
  if (palette === 'clay') return styles.clayStage
  return styles.coastStage
}

export function WidgetViewsThemingFigure() {
  const [mode, setMode] = useState<ViewMode>('Full Color')
  const [locked, setLocked] = useState(true)
  const [palette, setPalette] = useState<MaterialPalette>('sage')

  const accented = mode === 'Accented'

  let screen: ReactNode
  if (mode === 'Lock Screen') {
    screen = (
      <div className={`${styles.surface} ${styles.lock}`}>
        <LockClock />
        <div className={styles.accessories}>
          <div className={styles.accessoryGauge} aria-label="Steps gauge, 84 percent">
            <GaugeRing value={84} />
            <strong>84</strong>
            <Glyph name="bolt" size={7} />
          </div>
          <div className={styles.accessoryRect}>
            <span><Glyph name={locked ? 'lock' : 'unlock'} size={9} />Vault PIN</span>
            {locked ? (
              <strong className={styles.redacted} aria-label="PIN hidden while locked"><span /><span /><span /><span /></strong>
            ) : (
              <strong>4829</strong>
            )}
          </div>
        </div>
        <button type="button" className={styles.unlockButton} onClick={() => setLocked(locked === false)}>
          <Glyph name={locked ? 'unlock' : 'lock'} size={11} />
          {locked ? 'Unlock' : 'Lock'}
        </button>
      </div>
    )
  } else if (mode === 'Material You') {
    screen = (
      <div className={`${styles.surface} ${styles.material}`} data-palette={palette}>
        <span className={styles.glance} aria-hidden="true">Thu, Dec 10</span>
        <article className={styles.materialWidget} aria-label="Visuals widget with Material You colors">
          <span className={styles.materialBadge}>This week</span>
          <strong className={styles.materialTitle}>Coast walk</strong>
          <span className={styles.materialMeta}>12.4 km · 4 walks</span>
          <span className={styles.bars} aria-hidden="true">
            {weekBars.map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
          </span>
        </article>
        <div className={styles.paletteRow}>
          <span>Wallpaper colors</span>
          <div role="group" aria-label="Wallpaper colors" className={styles.paletteSwatches}>
            {materialPalettes.map(item => (
              <button
                key={item.value}
                type="button"
                data-palette={item.value}
                aria-label={item.title}
                aria-pressed={palette === item.value}
                onClick={() => setPalette(item.value)}
              />
            ))}
          </div>
        </div>
      </div>
    )
  } else {
    screen = (
      <div className={`${styles.surface} ${accented ? styles.tinted : styles.linen}`}>
        <article className={styles.visualsWidget} data-mode={accented ? 'accented' : 'fullColor'} aria-label={`Visuals widget, ${mode}`}>
          <div className={styles.photo} aria-hidden="true"><div><CoastPhoto /></div></div>
          <div className={styles.visualsHead}>
            <strong>Coast walk</strong>
            <span>12.4 km</span>
          </div>
          <span className={styles.bars} aria-hidden="true">
            {weekBars.map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
          </span>
          <span className={styles.visualsNote}>{accented ? 'Photo hidden, text and chart tinted' : 'Full color on the Home Screen'}</span>
        </article>
      </div>
    )
  }

  return (
    <DemoFigure
      file="Visuals.widget.tsx"
      label="Interactive widget views and theming showcase covering fullColor, accented, Lock Screen, and Material You"
      caption="Switch rendering modes or Material You wallpaper colors to see how the same views adapt."
      stageClassName={viewsStageClass(mode, palette)}
      controls={<Choices label="Rendering mode" options={['Full Color', 'Accented', 'Lock Screen', 'Material You'] as const} value={mode} onChange={setMode} />}
      code={
        <>
          <span>&lt;<b>Column</b> background=<i>&quot;surface&quot;</i> spacing={'{8}'}&gt;</span>
          <span data-active={mode === 'Full Color' || accented}>{'  '}&lt;<b>Image</b> source={'{{'} asset: <i>&apos;coast.jpg&apos;</i> {'}}'}</span>
          <span data-active={mode === 'Full Color' || accented}>{'    '}renderingModes={'{['}<i>&apos;fullColor&apos;</i>{']}'} /&gt;</span>
          <span data-active={accented}>{'  '}&lt;<b>Text</b> accentable&gt;Coast walk&lt;/<b>Text</b>&gt;</span>
          <span data-active={accented}>{'  '}&lt;<b>Chart</b> kind=<i>&quot;bar&quot;</i> points={'{week}'} accentable /&gt;</span>
          <span data-active={mode === 'Material You'}>{'  '}&lt;<b>Text</b> color=<i>&quot;onPrimaryContainer&quot;</i></span>
          <span data-active={mode === 'Material You'}>{'    '}background=<i>&quot;primaryContainer&quot;</i>&gt;</span>
          <span data-active={mode === 'Material You'}>{'    '}This week</span>
          <span>{'  '}&lt;/<b>Text</b>&gt;</span>
          <span data-active={mode === 'Lock Screen'}>{'  '}&lt;<b>Gauge</b> value={'{84}'} style=<i>&quot;circular&quot;</i> /&gt;</span>
          <span data-active={mode === 'Lock Screen'}>{'  '}&lt;<b>Text</b> privacySensitive&gt;{'{vault.pin}'}&lt;/<b>Text</b>&gt;</span>
          <span>&lt;/<b>Column</b>&gt;</span>
        </>
      }
    >
      {screen}
    </DemoFigure>
  )
}

type ActivitySurface = 'Lock Screen' | 'Dynamic Island' | 'Android Live Update'

const focusSteps = 5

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

    const timers: Array<number> = []
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting !== true) return
      observer.disconnect()
      timers.push(window.setTimeout(() => setSurface('Dynamic Island'), 1400))
      timers.push(window.setTimeout(() => setExpanded(true), 2300))
      timers.push(window.setTimeout(() => setExpanded(false), 4300))
      timers.push(window.setTimeout(() => setSurface('Lock Screen'), 5200))
    }, { threshold: 0.4 })
    observer.observe(element)

    function stopPlayback() {
      observer.disconnect()
      for (const timer of timers) window.clearTimeout(timer)
    }

    motion.addEventListener('change', stopPlayback)
    return () => {
      stopPlayback()
      motion.removeEventListener('change', stopPlayback)
    }
  }, [autoplay])

  function logStep() {
    setAutoplay(false)
    setLogged(logged + 1)
    setStep(step >= focusSteps ? 1 : step + 1)
  }

  const island = surface === 'Dynamic Island'
  const minutesLeft = `${String(25 - step * 4).padStart(2, '0')}:40`

  let screen: ReactNode
  if (surface === 'Android Live Update') {
    screen = (
      <div className={`${styles.surface} ${styles.shade}`}>
        <div className={styles.shadeHeader} aria-hidden="true">
          <strong>9:41</strong>
          <span>Thu, Dec 10</span>
        </div>
        <article className={styles.notification} aria-label="Deep work Live Update notification">
          <div className={styles.notificationApp}>
            <span className={styles.notificationIcon}><Glyph name="bolt" size={8} /></span>
            Nitro Example · now
          </div>
          <div className={styles.notificationBody}>
            <strong>Deep work</strong>
            <span>Step {step} of {focusSteps} · {minutesLeft} left</span>
          </div>
          <span className={styles.segments} aria-hidden="true">
            {Array.from({ length: focusSteps }, (_, index) => <span key={index} data-done={index < step} />)}
          </span>
          <div className={styles.notificationActions}>
            <button type="button" onClick={logStep}>Log</button>
          </div>
        </article>
      </div>
    )
  } else {
    screen = (
      <div className={`${styles.surface} ${styles.lock}`} data-dimmed={island}>
        <LockClock />
        {surface === 'Lock Screen' && (
          <article className={styles.activityBanner} aria-label="Deep work Live Activity">
            <div className={styles.activityTop}>
              <span className={styles.activityIcon}><Glyph name="bolt" size={11} /></span>
              <strong>Deep work</strong>
              <time>{minutesLeft}</time>
            </div>
            <div className={styles.activityRow}>
              <span>Step {step} of {focusSteps}</span>
              <button type="button" onClick={logStep}>Log</button>
            </div>
            <Progress value={step} total={focusSteps} />
          </article>
        )}
      </div>
    )
  }

  const overlay = island ? (
    <button
      type="button"
      className={styles.island}
      data-expanded={expanded}
      aria-expanded={expanded}
      aria-label={expanded ? 'Collapse the Dynamic Island' : 'Expand the Dynamic Island'}
      onClick={() => {
        setAutoplay(false)
        setExpanded(expanded === false)
      }}
    >
      <span className={styles.islandLeading}><Glyph name="bolt" size={expanded ? 13 : 9} /></span>
      <span className={styles.islandTrailing}>
        {expanded ? <time>{minutesLeft}</time> : <IslandRing value={step} total={focusSteps} />}
      </span>
      <span className={styles.islandDetail}>
        <strong>Deep work</strong>
        <span>Step {step} of {focusSteps}</span>
        <Progress value={step} total={focusSteps} />
      </span>
    </button>
  ) : undefined

  return (
    <DemoFigure
      ref={figure}
      file="Focus.activity.tsx"
      label="Interactive Live Activity showing the iOS Lock Screen, Dynamic Island, and Android Live Updates"
      caption="Tap Log on the Lock Screen or Android notification, or tap the Dynamic Island to expand it."
      stageClassName={surface === 'Android Live Update' ? styles.shadeStage : styles.lockStage}
      overlay={overlay}
      onFocusCapture={() => setAutoplay(false)}
      onPointerDownCapture={() => setAutoplay(false)}
      controls={
        <Choices
          label="Activity surface"
          options={['Lock Screen', 'Dynamic Island', 'Android Live Update'] as const}
          value={surface}
          onChange={next => {
            setAutoplay(false)
            setSurface(next)
          }}
        />
      }
      code={
        <>
          <span><b>defineLiveActivity</b>({'{'}</span>
          <span>{'  '}kind: <i>&apos;example-focus&apos;</i>,</span>
          <span data-active={logged > 0}>{'  '}actions: {'{'} <b>toggleFocusNote</b>() {'{ … }'} {'}'},</span>
          <span>{'  '}render: (attrs, {'{'} step {'}'}) =&gt; ({'{'}</span>
          <span data-active={island || surface === 'Android Live Update'}>{'    '}keylineTint: <i>&apos;#FF7A33&apos;</i>,</span>
          <span data-active={surface !== 'Dynamic Island'}>{'    '}lockScreen: &lt;<b>Column</b>&gt;…&lt;<b>Button</b></span>
          <span data-active={surface !== 'Dynamic Island'}>{'      '}action=<i>&quot;toggleFocusNote&quot;</i>&gt;Log&lt;/<b>Button</b>&gt;,</span>
          <span data-active={island && expanded === false}>{'    '}compact: {'{'} leading: &lt;<b>Icon</b> /&gt;,</span>
          <span data-active={island && expanded === false}>{'      '}trailing: &lt;<b>ProgressRing</b> value={'{step}'} /&gt; {'}'},</span>
          <span data-active={island && expanded}>{'    '}expanded: {'{'} bottom: &lt;<b>ProgressBar</b></span>
          <span data-active={island && expanded}>{'      '}value={'{step}'} total={'{5}'} /&gt; {'}'},</span>
          <span>{'  '}{'})'},</span>
          <span>{'}'})</span>
        </>
      }
    >
      {screen}
    </DemoFigure>
  )
}

function IslandRing({ value, total }: { value: number; total: number }) {
  const length = 2 * Math.PI * 9
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className={styles.islandRing}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="9" strokeDasharray={`${(length * value) / total} ${length}`} transform="rotate(-90 12 12)" />
    </svg>
  )
}

type ControlPlatform = 'iOS Control Center' | 'Android Quick Settings'
type ControlFocus = 'pulse' | 'quiet' | 'config'

const decorativeControls = [{ glyph: 'wifi' }, { glyph: 'bluetooth' }, { glyph: 'flashlight' }, { glyph: 'timer' }] as const

export function ControlsTileFigure() {
  const [platform, setPlatform] = useState<ControlPlatform>('iOS Control Center')
  const [count, setCount] = useState(0)
  const [step, setStep] = useState<1 | 5>(1)
  const [quiet, setQuiet] = useState(false)
  const [focus, setFocus] = useState<ControlFocus>('pulse')

  const ios = platform === 'iOS Control Center'
  const showsQuiet = focus === 'quiet'

  let code: ReactNode
  if (showsQuiet) {
    code = (
      <>
        <span><b>defineControl</b>({'{'}</span>
        <span>{'  '}kind: <i>&apos;example-quiet-mode&apos;</i>,</span>
        <span>{'  '}type: <i>&apos;toggle&apos;</i>, tint: <i>&apos;purple&apos;</i>,</span>
        <span>{'  '}state() {'{'}</span>
        <span>{'    '}const quiet = readQuietMode()</span>
        <span data-active={true}>{'    '}return {'{'} isOn: quiet,</span>
        <span data-active={true}>{'      '}icon: quiet ? <i>&apos;moon.fill&apos;</i> : <i>&apos;sun.max.fill&apos;</i>,</span>
        <span data-active={true}>{'      '}status: quiet ? <i>&apos;Silenced&apos;</i> : <i>&apos;Active&apos;</i> {'}'}</span>
        <span>{'  }'},</span>
        <span data-active={true}>{'  '}<b>perform</b>(isOn) {'{'} <span className={styles.codeComment}>{`// ${String(quiet)}`}</span></span>
        <span>{'    '}Widgets.setData(<i>&apos;example-quiet-mode&apos;</i>, isOn)</span>
        <span>{'  }'},</span>
        <span>{'}'})</span>
      </>
    )
  } else {
    code = (
      <>
        <span><b>defineControl</b>({'{'}</span>
        <span>{'  '}kind: <i>&apos;example-pulse&apos;</i>,</span>
        <span>{'  '}type: <i>&apos;button&apos;</i>, tint: <i>&apos;#D94A00&apos;</i>,</span>
        <span data-active={focus === 'config'}>{'  '}promptsForUserConfiguration: <b>true</b>,</span>
        <span data-active={focus === 'config'}>{'  '}parameters: [{'{'} name: <i>&apos;step&apos;</i>, type: <i>&apos;number&apos;</i>,</span>
        <span data-active={focus === 'config'}>{'    '}default: 1 {'}'}] <b>as const</b>,</span>
        <span data-active={focus === 'pulse'}>{'  '}state({'{'} configuration {'}'}) {'{'}</span>
        <span data-active={focus === 'pulse'}>{'    '}return {'{'} title: <i>`Pulse (${'{count}'})`</i>,</span>
        <span data-active={true}>{'      '}status: <i>`+${'{configuration.step}'}`</i> {'}'} <span className={styles.codeComment}>{`// +${step}`}</span></span>
        <span>{'  '}{'}'},</span>
        <span data-active={focus === 'pulse'}>{'  '}<b>perform</b>({'{'} configuration {'}'}) {'{ … }'},</span>
        <span>{'}'})</span>
      </>
    )
  }

  return (
    <DemoFigure
      file={showsQuiet ? 'QuietMode.control.ts' : 'Pulse.control.ts'}
      label="Interactive Control Center and Android Quick Settings tile demo"
      caption="Tap Pulse or Quiet Mode, or change Pulse's step parameter to configure the control."
      stageClassName={ios ? styles.lockStage : styles.shadeStage}
      controls={<Choices label="Control surface" options={['iOS Control Center', 'Android Quick Settings'] as const} value={platform} onChange={setPlatform} />}
      code={code}
    >
      <div className={`${styles.surface} ${ios ? styles.controlCenter : styles.shade}`}>
        {ios === false && (
          <>
            <div className={styles.shadeHeader} aria-hidden="true">
              <strong>9:41</strong>
              <span>Thu, Dec 10</span>
            </div>
            <span className={styles.brightness} aria-hidden="true"><span><Glyph name="sun" size={11} /></span></span>
          </>
        )}
        <div className={ios ? styles.ccGrid : styles.qsGrid}>
          <button
            type="button"
            className={ios ? styles.ccTile : styles.qsTile}
            data-control="pulse"
            data-on={count > 0}
            onClick={() => {
              setFocus('pulse')
              setCount(count + step)
            }}
          >
            <span className={styles.tileIcon}><Glyph name="bolt" size={ios ? 13 : 12} /></span>
            <span className={styles.tileText}>
              <strong>Pulse ({count})</strong>
              <small>+{step}</small>
            </span>
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={quiet}
            className={ios ? styles.ccTile : styles.qsTile}
            data-control="quiet"
            data-on={quiet}
            onClick={() => {
              setFocus('quiet')
              setQuiet(quiet === false)
            }}
          >
            <span className={styles.tileIcon}><Glyph name={quiet ? 'moon' : 'sun'} size={ios ? 13 : 12} /></span>
            <span className={styles.tileText}>
              <strong>Quiet Mode</strong>
              <small>{quiet ? 'Silenced' : 'Active'}</small>
            </span>
          </button>
          {decorativeControls.map(item => (
            <span key={item.glyph} className={ios ? styles.ccRound : styles.qsRound} aria-hidden="true">
              <span className={styles.tileIcon}><Glyph name={item.glyph} size={12} /></span>
            </span>
          ))}
        </div>
        <div className={ios ? styles.ccConfig : styles.qsConfig}>
          <span>Pulse step</span>
          <div role="group" aria-label="Pulse step">
            {([1, 5] as const).map(value => (
              <button
                key={value}
                type="button"
                aria-pressed={step === value}
                onClick={() => {
                  setFocus('config')
                  setStep(value)
                }}
              >
                +{value}
              </button>
            ))}
          </div>
        </div>
      </div>
    </DemoFigure>
  )
}

type WorkerPhase = 'idle' | 'booting' | 'done' | 'pinned'

export function AndroidWidgetsFigure() {
  const [seconds, setSeconds] = useState(595)
  const [quiet, setQuiet] = useState(false)
  const [phase, setPhase] = useState<WorkerPhase>('idle')
  const [pinning, setPinning] = useState(false)
  const bootTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const id = window.setInterval(() => {
      setSeconds(previous => (previous <= 1 ? 600 : previous - 1))
    }, 1000)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(bootTimer.current)
    }
  }, [])

  const chronometer = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  function toggleQuiet() {
    const next = quiet === false
    setPinning(false)
    setPhase('booting')
    window.clearTimeout(bootTimer.current)
    bootTimer.current = window.setTimeout(() => {
      setQuiet(next)
      setPhase('done')
    }, 600)
  }

  let status: string
  if (phase === 'booting') status = 'Waking NitroWidgetWorker'
  else if (phase === 'done') status = `Redrawn headlessly · Quiet ${quiet ? 'on' : 'off'}`
  else if (phase === 'pinned') status = 'Pinned example-visuals'
  else status = 'App process stopped'

  return (
    <DemoFigure
      file="src/index.tsx"
      label="Interactive Android Glance demo with a live Chronometer, headless WorkManager refresh, and widget pinning"
      caption="Flip the switch while the app process is stopped, or pin a widget with Widgets.requestPin()."
      stageClassName={styles.androidStage}
      code={
        <>
          <span data-active={phase === 'idle' && pinning === false}><b>Widgets.register</b>(exampleWidgets, {'{'}</span>
          <span>{'  '}scheme: <i>&apos;myapp&apos;</i>,</span>
          <span>{'  '}controls: [pulseControl, quietModeControl],</span>
          <span>{'  '}activities: [focusActivity],</span>
          <span>{'}'})</span>
          <span>{' '}</span>
          <span data-active={pinning || phase === 'pinned'}>await <b>Widgets.requestPin</b>(<i>&apos;example-visuals&apos;</i>)</span>
          <span data-active={pinning}>await <b>Widgets.updatePreview</b>(<i>&apos;example-visuals&apos;</i>)</span>
          <span>{' '}</span>
          <span data-active={phase === 'booting' || phase === 'done'} className={styles.codeComment}>{'// Cold taps wake NitroWidgetWorker, which'}</span>
          <span data-active={phase === 'booting' || phase === 'done'} className={styles.codeComment}>{'// boots Hermes and redraws the widget.'}</span>
        </>
      }
    >
      <div className={`${styles.surface} ${styles.android}`}>
        <div className={styles.glanceHeader} aria-hidden="true">
          <strong>Thursday, Dec 10</strong>
          <span>Focus block until 10:00</span>
        </div>
        <article className={styles.focusWidget} aria-label="Focus widget">
          <div className={styles.focusTime}>
            <span><Glyph name="timer" size={10} />Focus</span>
            <strong>{chronometer}</strong>
          </div>
          <div className={styles.focusSwitch}>
            <span aria-hidden="true">Quiet</span>
            <button
              type="button"
              role="switch"
              aria-checked={quiet}
              aria-label="Quiet"
              className={styles.m3Switch}
              data-busy={phase === 'booting'}
              onClick={toggleQuiet}
            >
              <span>{quiet && <Glyph name="check" size={8} />}</span>
            </button>
          </div>
        </article>
        <output className={styles.workerPill} data-phase={phase} aria-live="polite">
          <span aria-hidden="true" />
          {status}
        </output>

        <button type="button" className={styles.pinButton} onClick={() => setPinning(true)}>
          <Glyph name="plus" size={11} />
          Pin widget
        </button>

        {pinning && (
          <div className={styles.scrim}>
            <section className={styles.pinSheet} aria-label="Add to Home screen">
              <span className={styles.sheetHandle} aria-hidden="true" />
              <strong>Add to Home screen</strong>
              <div className={styles.pinPreview} aria-hidden="true">
                <span className={styles.pinPreviewTitle}>Coast walk<small>12.4 km</small></span>
                <span className={styles.bars}>
                  {weekBars.map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
                </span>
              </div>
              <span className={styles.pinCaption}>Visuals · 4 × 2 · Live preview</span>
              <div className={styles.pinActions}>
                <button type="button" onClick={() => setPinning(false)}>Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    setPinning(false)
                    setPhase('pinned')
                  }}
                >
                  Add
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </DemoFigure>
  )
}
