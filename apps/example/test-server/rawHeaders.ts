// Serves responses whose headers Bun.serve rewrites, such as a 304 that keeps its Content-Length.
// `react-nitro test` starts it through `harness.servers` in app.json and forwards its port to Android devices.
import { createServer } from 'node:http'

const port = Number(process.env.PORT ?? 9877)

const server = createServer((request, response) => {
  if (request.url === '/not-modified') {
    response.writeHead(304, { 'Content-Length': '1000000' })
    response.end()
    return
  }
  response.writeHead(404)
  response.end()
})

server.listen(port, '0.0.0.0', () => console.log(`Raw header server listening on port ${port}`))
