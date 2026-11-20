import type { ReactNode } from 'react'
import { DemoFigure } from './demo-figure'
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

export function ComponentExample({ name, title, caption, code, highlight, children }: ExampleProps) {
  const lines = code.split('\n')
  const excerpt = lines.map((line, index) => {
    const active = highlight !== undefined && line.includes(highlight)
    return <span key={index} data-active={active}><ExampleLine line={line} /></span>
  })

  return (
    <DemoFigure label={`Interactive ${name} example`} caption={caption} code={excerpt} fullPhone>
      <div className={styles.app}>
        <strong className={styles.title}>{title}</strong>
        {children}
      </div>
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
