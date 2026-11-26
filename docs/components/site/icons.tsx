import {
  IconArrowRight,
  IconAtom,
  IconBracketsCurly,
  IconBrightnessIncrease,
  IconCheck,
  IconCopiesFilled,
  IconSparkle,
} from 'nucleo-micro-bold'

// Nucleo Micro Bold icons, with the Filled variant wherever the set has one.
// CSS sets each icon's size; the set has no moon or brand logos, so those stay drawn here.

export function CopyIcon() {
  return <IconCopiesFilled aria-hidden />
}

export function CheckIcon() {
  return <IconCheck aria-hidden />
}

export function SunIcon() {
  return <IconBrightnessIncrease aria-hidden />
}

/** A filled crescent on the same 20px grid as the Nucleo icons. */
export function MoonIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden>
      <path
        fill="currentColor"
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

/** The Why cells' icons: braces for TypeScript, an atom for React and sparkles for skills. */
export function ReasonIcon({ name }: { name: 'typescript' | 'react' | 'skills' }) {
  if (name === 'typescript') {
    return <IconBracketsCurly aria-hidden />
  }
  if (name === 'react') {
    return <IconAtom aria-hidden />
  }
  return <IconSparkle aria-hidden />
}
