import { source } from '@/source'
import { DocsLayout } from 'fumadocs-ui/layouts/docs'
import type { ReactNode } from 'react'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout tree={source.pageTree} nav={{ title: 'React Nitro', url: '/docs' }}>
      {children}
    </DocsLayout>
  )
}
