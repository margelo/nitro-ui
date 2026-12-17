import { useId } from 'react'

// Pro frame and status bar geometry from Margelo's react-native-tgfx docs.
export function IPhoneFrame() {
  const id = useId()
  const outline = `${id}-outline`
  const titanium = `${id}-titanium`

  return (
    <svg aria-hidden="true" focusable="false" width="100%" height="100%" viewBox="-13 -13 428 900">
      <defs>
        <path id={outline} d="M71 0h260c46 0 71 25 71 71v732c0 46-25 71-71 71H71c-46 0-71-25-71-71V71C0 25 25 0 71 0Z" />
        <linearGradient id={titanium} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop stopColor="var(--titanium-highlight)" />
          <stop offset=".22" stopColor="var(--titanium-mid)" />
          <stop offset=".48" stopColor="var(--titanium-sheen)" />
          <stop offset=".74" stopColor="var(--titanium-shadow)" />
          <stop offset="1" stopColor="var(--titanium-edge)" />
        </linearGradient>
      </defs>
      <g fill="none">
        <use href={`#${outline}`} stroke={`url(#${titanium})`} strokeWidth="26" />
        <use href={`#${outline}`} stroke="#2c2c2d" strokeWidth="20" />
        <use href={`#${outline}`} stroke="#0b0b0c" strokeWidth="18.5" />
      </g>
      <use href={`#${outline}`} fill="var(--screen)" />

      <rect x="153.5" y="14" width="95" height="37" rx="18.5" fill="#000" />
      <g fill="currentColor">
        <text x="69.25" y="39" textAnchor="middle" fontSize="17.67" fontWeight="590">9:41</text>
        <StatusIcons />
        <rect x="129" y="861" width="144" height="5" rx="2.5" />
      </g>
    </svg>
  )
}

// Signal, Wi-Fi and battery, drawn in the frame's coordinates between x 285 and 373.
export function StatusIcons() {
  return (
    <>
      <g transform="translate(285.25 26.33)">
        <rect y="7.34" width="3.33" height="6.33" rx="1.67" />
        <rect x="5.67" y="5" width="3.33" height="8.67" rx="1.67" />
        <rect x="11.33" y="2.67" width="3.33" height="11" rx="1.67" />
        <rect x="17" width="3.33" height="13.67" rx="1.67" />
      </g>
      <g transform="translate(313.58 25.33)">
        <path d="M1.4 4.8a12 12 0 0 1 16.5 0M5 8.5a7 7 0 0 1 9.3 0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M7.4 11.2a3.5 3.5 0 0 1 4.5 0q.6.5 0 1.1l-1.6 1.6q-.6.7-1.3 0l-1.6-1.6q-.6-.6 0-1.1Z" />
      </g>
      <rect x="340.91" y="25.66" width="26.33" height="13.67" rx="5" />
      <path d="M368.24 30q4 2.5 0 5Z" />
    </>
  )
}
