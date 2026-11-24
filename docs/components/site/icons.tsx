/** The logo's two orange parallelograms. */
export function LogoMark() {
  return (
    <svg viewBox="0 0 209 179" aria-hidden>
      <path fill="#ff5a0b" d="M63 0H145L81 113H0Z" />
      <path fill="#ff5a0b" d="M127 67H209L144 179H62Z" />
    </svg>
  )
}

export function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="none" stroke="currentColor" strokeWidth="1.8" d="M8 8h11v11H8z M5 16V5h11" />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="none" stroke="currentColor" strokeWidth="2" d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

export function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="none" stroke="currentColor" strokeWidth="1.8" d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  )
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

/** Line icons for the feature grid, drawn on a 24px square. */
export function FeatureIcon({ name }: { name: 'lists' | 'input' | 'navigation' | 'images' | 'type' | 'network' }) {
  let paths: string[]
  if (name === 'lists') {
    paths = ['M4 5h16M4 10h16M4 15h16M4 20h10']
  } else if (name === 'input') {
    paths = ['M3 6h18v12H3zM8 9v6M6.5 9h3M6.5 15h3']
  } else if (name === 'navigation') {
    paths = ['M3 5h10v14H3zM9 5h12v14H9z']
  } else if (name === 'images') {
    paths = ['M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6', 'M17.6 8.5a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0Z']
  } else if (name === 'type') {
    paths = ['M4 20L10 4h1l6 16M6.5 14h8.5', 'M17 4h4v4']
  } else {
    paths = ['M4 7h11M11 3l4 4-4 4M20 17H9M13 13l-4 4 4 4']
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      {paths.map((d) => (
        <path key={d} fill="none" stroke="currentColor" strokeWidth="1.6" d={d} />
      ))}
    </svg>
  )
}
