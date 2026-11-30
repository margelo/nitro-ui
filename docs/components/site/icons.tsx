import { IconArrowRight, IconCheck, IconClone } from 'nucleo-micro-bold'
import { IconBracketsCurlyFillDuo18, IconCodeFillDuo18, IconSparkle2FillDuo18 } from 'nucleo-ui-fill-duo-18'

// Nucleo Micro Bold icons in their outline style. CSS sets each icon's size. The set has
// no outline sun, no moon and no brand logos, so those are drawn here on its 20px grid.

export function CopyIcon() {
  return <IconClone aria-hidden />
}

export function CheckIcon() {
  return <IconCheck aria-hidden />
}

export function SunIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden>
      <circle cx="10" cy="10" r="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        d="M10 1.75v1.5M10 16.75v1.5M1.75 10h1.5M16.75 10h1.5M4.17 4.17l1.06 1.06M14.77 14.77l1.06 1.06M4.17 15.83l1.06-1.06M14.77 5.23l1.06-1.06"
      />
    </svg>
  )
}

export function MoonIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        d="M16.5 12.2A6.75 6.75 0 0 1 7.8 3.5a6.75 6.75 0 1 0 8.7 8.7Z"
      />
    </svg>
  )
}

export function ArrowIcon() {
  return <IconArrowRight aria-hidden />
}

export function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"
      />
    </svg>
  )
}

/** The Why cells' icons from Nucleo UI's 18px two-tone fill set, shown at 16px: braces for TypeScript, JSX tags for React and sparkles for skills. */
export function ReasonIcon({ name }: { name: 'typescript' | 'react' | 'skills' }) {
  // Inline, so the size wins over the cell's 24px icon rule.
  const size = { width: 16, height: 16 }
  if (name === 'typescript') {
    return <IconBracketsCurlyFillDuo18 aria-hidden style={size} />
  }
  if (name === 'react') {
    return <IconCodeFillDuo18 aria-hidden style={size} />
  }
  return <IconSparkle2FillDuo18 aria-hidden style={size} />
}
