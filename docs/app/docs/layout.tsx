import { Logo } from '@/components/site/logo'
import { source } from '@/source'
import { DocsLayout } from 'fumadocs-ui/layouts/docs'
import type { ReactNode } from 'react'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout tree={source.pageTree} nav={{ title: <Logo className="h-6 w-auto" />, url: '/' }}>
      {children}
    </DocsLayout>
  )
}
