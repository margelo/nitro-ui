const log: string[] = []
const server = Bun.serve({
  port: Number(process.env.PORT ?? 9877),
  hostname: '127.0.0.1',
  fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/etag') {
      const headers = { ETag: '"v1"', 'Cache-Control': 'max-age=0' }
      const inm = request.headers.get('If-None-Match')
      const matched = inm === headers.ETag
      console.log(`${url.search} If-None-Match=${inm} -> ${matched ? 304 : 200}`)
      if (matched) return new Response(null, { status: 304, headers: headers })
      return Response.json({ version: 1 }, { headers: headers })
    }
    return new Response('not found', { status: 404 })
  },
})
console.log(`listening ${server.port}`)
