import type { ReactNode } from 'react'
import { IPhoneFrame } from '../figures/iphone-frame'
import styles from './code-sample.module.css'

// The Field notes screen from the docs' first-screen guide, shortened, as
// numbered lines so a variation can light or annotate single lines.

const K = ({ children }: { children: string }) => <span className={styles.k}>{children}</span>
const S = ({ children }: { children: string }) => <span className={styles.s}>{children}</span>
const T = ({ children }: { children: string }) => <span className={styles.t}>{children}</span>
const D = ({ children }: { children: string }) => <span className={styles.d}>{children}</span>
/** A JSX prop name. */
const A = ({ children }: { children: string }) => <span className={styles.a}>{children}</span>
/** A number. */
const N = ({ children }: { children: string }) => <span className={styles.n}>{children}</span>
/** A function being declared or called. */
const F = ({ children }: { children: string }) => <span className={styles.f}>{children}</span>
/** Punctuation: brackets, braces, parentheses and operators. */
const P = ({ children }: { children: string }) => <span className={styles.p}>{children}</span>

/** An opening or closing JSX tag's bracket and name. */
const Tag = ({ open, name }: { open: '<' | '</'; name: string }) => (
  <>
    <D>{open}</D>
    <T>{name}</T>
  </>
)

export const fieldNotesLines: ReactNode[] = [
  <>
    <K>import</K> <P>{'{'}</P> useState <P>{'}'}</P> <K>from</K> <S>{"'react'"}</S>
  </>,
  <>
    <K>import</K> <P>{'{'}</P> Text<P>,</P> TextInput<P>,</P> View<P>,</P> useSafeAreaInsets <P>{'}'}</P>{' '}
    <K>from</K> <S>{"'react-nitro-renderer'"}</S>
  </>,
  '',
  <>
    <K>export</K> <K>function</K> <F>App</F>
    <P>{'() {'}</P>
  </>,
  <>
    {'  '}
    <K>const</K> <P>[</P>note<P>,</P> setNote<P>]</P> <P>=</P> <F>useState</F>
    <P>(</P>
    <S>{"''"}</S>
    <P>)</P>
  </>,
  <>
    {'  '}
    <K>const</K> insets <P>=</P> <F>useSafeAreaInsets</F>
    <P>()</P>
  </>,
  '',
  <>
    {'  '}
    <K>return</K> <P>(</P>
  </>,
  <>
    {'    '}
    <Tag open="<" name="View" /> <A>layout</A>
    <P>{'={{'}</P> flex<P>:</P> <N>1</N>
    <P>,</P> paddingTop<P>:</P> insets<P>.</P>top <P>+</P> <N>24</N>
    <P>,</P> paddingHorizontal<P>:</P> <N>20</N> <P>{'}}'}</P>
    <D>{'>'}</D>
  </>,
  <>
    {'      '}
    <Tag open="<" name="Text" /> <A>fontSize</A>
    <P>{'={'}</P>
    <N>28</N>
    <P>{'}'}</P> <A>fontWeight</A>
    <P>=</P>
    <S>{'"bold"'}</S>
    <D>{'>'}</D>
    Field notes
    <Tag open="</" name="Text" />
    <D>{'>'}</D>
  </>,
  <>
    {'      '}
    <Tag open="<" name="TextInput" />
  </>,
  <>
    {'        '}
    <A>placeholder</A>
    <P>=</P>
    <S>{'"What did you notice?"'}</S>
  </>,
  <>
    {'        '}
    <A>onTextChanged</A>
    <P>{'={('}</P>
    change
    <P>{') =>'}</P> <F>setNote</F>
    <P>(</P>change<P>.</P>text<P>{')}'}</P>
  </>,
  <>
    {'      '}
    <D>{'/>'}</D>
  </>,
  <>
    {'      '}
    <Tag open="<" name="Text" />
    <D>{'>'}</D>
    <P>{'{'}</P>note<P>{'}'}</P>
    <Tag open="</" name="Text" />
    <D>{'>'}</D>
  </>,
  <>
    {'    '}
    <Tag open="</" name="View" />
    <D>{'>'}</D>
  </>,
  <>
    {'  '}
    <P>)</P>
  </>,
  <P>{'}'}</P>,
]

/**
 * The file in an editor-style card: its name in the bar and numbered lines.
 * `lit` lights lines by number; `markers` adds a numbered dot after a line.
 * Without `header` the card is only the code; without `numbers` the lines stand alone.
 */
export function CodeCard({
  lit = [],
  markers = {},
  windowDots = false,
  header = true,
  numbers = true,
  className = '',
}: {
  lit?: number[]
  markers?: Record<number, string>
  windowDots?: boolean
  /** Shows the bar with the file name above the code. */
  header?: boolean
  /** Shows a line number before each line. */
  numbers?: boolean
  className?: string
}) {
  return (
    <div className={`${styles.card} ${className}`}>
      {header && (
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
      )}
      <pre className={styles.code}>
        <code>
          {fieldNotesLines.map((line, index) => {
            const number = index + 1
            const marker = markers[number]
            return (
              // The lines are fixed, so their position is a stable key.
              <span
                key={number}
                className={`${styles.line} ${numbers ? '' : styles.unnumbered} ${lit.includes(number) ? styles.lit : ''}`}
              >
                {numbers && <span className={styles.number}>{number}</span>}
                <span>
                  {/* A blank line keeps its height with a space. */}
                  {line === '' ? ' ' : line}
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
