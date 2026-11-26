import { RootProvider } from 'fumadocs-ui/provider/next'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { hedvig, plexMono, switzerStylesheet } from '@/components/site/fonts'
import './global.css'

export const metadata: Metadata = {
  title: { default: 'React Nitro', template: '%s | React Nitro' },
  description: 'Build native iOS and Android apps with React Nitro.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The font variables sit on <html>, where Tailwind's font tokens read them.
    <html lang="en" className={`${plexMono.variable} ${hedvig.variable}`} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <link rel="stylesheet" href={switzerStylesheet} precedence="default" />
        <RootProvider>{children}</RootProvider>
      </body>
    </html>
  )
}
