import type { ReactNode } from 'react'
import { DemoFigure } from './demo-figure'
import type { DuoPosture } from './duo-frame'
import styles from './component-example.module.css'

interface ExampleProps {
  name: string
  title: string
  caption: string
  code: string
  highlight?: string
  children: ReactNode
}

function ExampleLine({ line }: { line: string }) {
  const tokens = line.split(/(<\/?[\w.]+|"[^"]*"|'[^']*')/g)
  return tokens.map((token, index) => {
    if (token.startsWith('<')) return <b key={index}>{token}</b>
    if (token.startsWith('"') || token.startsWith("'")) return <i key={index}>{token}</i>
    return token
  })
}

function excerpt(code: string, highlight: string | undefined) {
  return code.split('\n').map((line, index) => {
    const active = highlight !== undefined && line.includes(highlight)
    return <span key={index} data-active={active}><ExampleLine line={line} /></span>
  })
}

export function ComponentExample({ name, title, caption, code, highlight, children }: ExampleProps) {
  return (
    <DemoFigure label={`${name} example`} caption={caption} code={excerpt(code, highlight)}>
      <div className={styles.app}>
        <strong className={styles.title}>{title}</strong>
        {children}
      </div>
    </DemoFigure>
  )
}

export interface SplitColumn {
  title: string
  back?: { title: string; onPress: () => void }
  children: ReactNode
}

interface SplitExampleProps {
  name: string
  caption: string
  code: string
  highlight?: string
  posture: DuoPosture
  controls?: ReactNode
  sidebar: SplitColumn
  detail?: SplitColumn
  placeholder: string
}

function SplitScreen({ column }: { column: SplitColumn }) {
  return (
    <div className={styles.app}>
      <div className={styles.bar}>
        {column.back !== undefined && (
          <button type="button" className={styles.back} onClick={column.back.onPress} aria-label={`Back to ${column.back.title}`}>‹</button>
        )}
        <strong className={styles.title}>{column.title}</strong>
      </div>
      {column.children}
    </div>
  )
}

export function SplitExample({ name, caption, code, highlight, posture, controls, sidebar, detail, placeholder }: SplitExampleProps) {
  let screens: ReactNode
  if (posture === 'closed') {
    screens = <SplitScreen column={detail ?? sidebar} />
  } else if (detail === undefined) {
    screens = (
      <>
        <SplitScreen column={sidebar} />
        <div className={styles.app}><p className={styles.placeholder}>{placeholder}</p></div>
      </>
    )
  } else {
    screens = (
      <>
        <SplitScreen column={sidebar} />
        <SplitScreen column={detail} />
      </>
    )
  }

  return (
    <DemoFigure label={`${name} example`} caption={caption} code={excerpt(code, highlight)} duo={posture} controls={controls}>
      <div className={styles.split} data-posture={posture}>{screens}</div>
    </DemoFigure>
  )
}

interface ChoicesProps<T extends string> {
  label: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
}

export function Choices<T extends string>({ label, options, value, onChange }: ChoicesProps<T>) {
  return (
    <div role="group" aria-label={label} className={styles.choices}>
      {options.map(option => (
        <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{option}</button>
      ))}
    </div>
  )
}

export function Action({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" className={styles.action} onClick={onClick}>{children}</button>
}
