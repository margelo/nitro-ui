import { serve } from 'bun'
import { bundle } from './bundle'

const entry = process.argv[2]
if (entry === undefined) throw new Error('Usage: bun dev.ts <entry>')

serve({
  port: 8081,
  async fetch() {
    const { output } = await bundle(entry)

    return new Response(output[0].code, {
      headers: {
        'Content-Type': 'application/javascript',
        'Cache-Control': 'no-store',
      },
    })
  },
})
