import type { ReactNode } from 'react'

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

export function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
      />
    </svg>
  )
}

export function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="none" stroke="currentColor" strokeWidth="1.8" d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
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

/**
 * Pixel icons for the Why cells, from the Pixelarticons-based set in Figma
 * (braces, react, sparkles), on a 24px grid in the current colour.
 */
export function ReasonIcon({ name }: { name: 'typescript' | 'react' | 'skills' }) {
  let shapes: ReactNode
  if (name === 'typescript') {
    shapes = (
      <path d="M4 4h6v2H4zM14 4h6v2h-6zM4 18h6v2H4zM14 18h6v2h-6zM4 6h2v5H4zM18 6h2v5h-2zM4 13h2v5H4zM18 13h2v5h-2zM2 11h2v2H2zM20 11h2v2h-2z" />
    )
  } else if (name === 'react') {
    shapes = (
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11 4V2H7V4H5V6H4V8H3V10H2V14H4V16H5V18H4V20H6V22H12V20H14V22H18V20H20V16H21V14H22V10H21V8H19V4H18V2H12V4H11ZM7 10H4V14H6V12H7V10ZM7 10H8V8H9V6H11V4H7V6H6V8H7V10ZM17 14H16V16H15V18H14V20H18V16H17V14ZM17 14H20V10H18V12H17V14ZM12 18V20H6V18H7V16H10V18H12ZM14 14V16H13V18H12V16H10V14H14ZM10 10V14H8V12H9V10H10ZM10 10H14V14H15V12H16V10H17V8H10V10ZM13 4V6H17V4H13Z"
      />
    )
  } else {
    shapes = (
      <path d="M11 1h2v4h-2zM11 19h2v4h-2zM9 5h2v4H9zM9 15h2v4H9zM13 5h2v4h-2zM13 15h2v4h-2zM5 9h4v2H5zM15 9h4v2h-4zM1 11h4v2H1zM19 11h4v2h-4zM5 13h4v2H5zM15 13h4v2h-4zM19 1h2v6h-2zM17 3h6v2h-6zM3 17h2v2H3zM1 19h2v2H1zM3 21h2v2H3zM5 19h2v2H5z" />
    )
  }
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" shapeRendering="crispEdges" aria-hidden>
      {shapes}
    </svg>
  )
}
