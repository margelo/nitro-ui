import type { ReactNode } from 'react'
import { IPhoneFrame } from '../figures/iphone-frame'
import styles from './code-sample.module.css'

// The Field notes screen from the docs' first-screen guide, shortened, as
// numbered lines so a variation can light or annotate single lines.

const K = ({ children }: { children: string }) => <span className={styles.k}>{children}</span>
const S = ({ children }: { children: string }) => <span className={styles.s}>{children}</span>
const T = ({ children }: { children: string }) => <span className={styles.t}>{children}</span>
const D = ({ children }: { children: string }) => <span className={styles.d}>{children}</span>

/** An opening or self-closing JSX tag: `<Name`, `</Name>` and so on, with the brackets dimmed. */
const Tag = ({ open, name, close }: { open: string; name: string; close: string }) => (
  <>
    <D>{open}</D>
    <T>{name}</T>
    <D>{close}</D>
  </>
)

export const fieldNotesLines: ReactNode[] = [
  <>
    <K>import</K> {'{ useState } '}
    <K>from</K> <S>{"'react'"}</S>
  </>,
  <>
    <K>import</K> {'{ Text, TextInput, View, useSafeAreaInsets } '}
    <K>from</K> <S>{"'react-nitro-renderer'"}</S>
  </>,
  '',
  <>
    <K>export function</K> <T>App</T>
    {'() {'}
  </>,
  <>
    {'  '}
    <K>const</K>
    {' [note, setNote] = useState('}
    <S>{"''"}</S>
    {')'}
  </>,
  <>
    {'  '}
    <K>const</K>
    {' insets = useSafeAreaInsets()'}
  </>,
  '',
  <>
    {'  '}
    <K>return</K>
    {' ('}
  </>,
  <>
    {'    '}
    <Tag open="<" name="View" close="" />
    {' layout={{ flex: 1, paddingTop: insets.top + 24, paddingHorizontal: 20 }}'}
    <D>{'>'}</D>
  </>,
  <>
    {'      '}
    <Tag open="<" name="Text" close="" />
    {' fontSize={28} fontWeight='}
    <S>{'"bold"'}</S>
    <D>{'>'}</D>
    {'Field notes'}
    <Tag open="</" name="Text" close=">" />
  </>,
  <>
    {'      '}
    <Tag open="<" name="TextInput" close="" />
  </>,
  <>
    {'        placeholder='}
    <S>{'"What did you notice?"'}</S>
  </>,
  <>{'        onTextChanged={(change) => setNote(change.text)}'}</>,
  <>
    {'      '}
    <D>{'/>'}</D>
  </>,
  <>
    {'      '}
    <Tag open="<" name="Text" close=">" />
    {'{note}'}
    <Tag open="</" name="Text" close=">" />
  </>,
  <>
    {'    '}
    <Tag open="</" name="View" close=">" />
  </>,
  <>{'  )'}</>,
  <>{'}'}</>,
]

/**
 * The file in an editor-style card: its name in the bar and numbered lines.
 * `lit` lights lines by number; `markers` adds a numbered dot after a line.
 */
export function CodeCard({
  lit = [],
  markers = {},
  windowDots = false,
  className = '',
}: {
  lit?: number[]
  markers?: Record<number, string>
  windowDots?: boolean
  className?: string
}) {
  return (
    <div className={`${styles.card} ${className}`}>
      <div className={styles.bar}>
        {windowDots && (
          <span className={styles.dots} aria-hidden>
            <i />
            <i />
            <i />
          </span>
        )}
        src/App.tsx
      </div>
      <pre className={styles.code}>
        <code>
          {fieldNotesLines.map((line, index) => {
            const number = index + 1
            const marker = markers[number]
            return (
              // The lines are fixed, so their position is a stable key.
              <span key={number} className={`${styles.line} ${lit.includes(number) ? styles.lit : ''}`}>
                <span className={styles.number}>{number}</span>
                <span>
                  {line}
                  {marker && <span className={styles.inlineMarker}>{marker}</span>}
                </span>
              </span>
            )
          })}
        </code>
      </pre>
    </div>
  )
}

/** The Field notes screen on an iPhone, as the code renders it; `typing` types the note in. */
export function FieldNotesPhone({ typing = false }: { typing?: boolean }) {
  const note = typing ? (
    <span className={styles.typed}>First frost</span>
  ) : (
    'First frost'
  )
  return (
    <div className={styles.phone} role="img" aria-label="The Field notes screen on an iPhone, with First frost typed in">
      <IPhoneFrame />
      <div className={styles.screen} aria-hidden>
        <div className={styles.appTitle}>Field notes</div>
        <div className={styles.field}>
          {note}
          {typing && <span className={styles.caret} />}
        </div>
        <div className={styles.previewLabel}>Preview</div>
        <div className={styles.preview}>{note}</div>
      </div>
    </div>
  )
}
