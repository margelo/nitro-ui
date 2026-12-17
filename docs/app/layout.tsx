import { Analytics } from '@vercel/analytics/next'
import { RootProvider } from 'fumadocs-ui/provider/next'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { hedvig, plexMono, switzerStylesheet } from '@/components/site/fonts'
import { siteDescription, siteName, siteUrl } from '@/components/site/site-config'
import './global.css'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteName, template: `%s | ${siteName}` },
  description: siteDescription,
  applicationName: siteName,
  icons: { icon: { url: '/icon.svg', type: 'image/svg+xml', sizes: 'any' } },
}

/** The browser chrome in the page colour, cream or dark brown. */
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3f0e8' },
    { media: '(prefers-color-scheme: dark)', color: '#1a120e' },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The font variables sit on <html>, where Tailwind's font tokens read them.
    <html lang="en" className={`${plexMono.variable} ${hedvig.variable}`} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <link rel="stylesheet" href={switzerStylesheet} precedence="default" />
        <RootProvider>{children}</RootProvider>
        <Analytics />
      </body>
    </html>
  )
}
