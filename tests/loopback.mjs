import { once } from 'node:events'
import { pathToFileURL } from 'node:url'

// Some Windows dynamic port ranges include ports rejected by both Node fetch
// and browsers. Skip privileged ports and https://fetch.spec.whatwg.org/#port-blocking
const blocked = new Set([
  1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566,
  6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080,
])

export async function listenLoopback(makeServer) {
  // Keep the approved listener bound. Reopening a previously probed port would
  // race other tests. A closed game server also loses its housekeeping timer.
  for (let i = 0; i < 16; ++i) {
    const app = makeServer()
    app.listen(0, '127.0.0.1')
    await once(app, 'listening')
    const { port } = app.address()
    if (port >= 1024 && !blocked.has(port)) return app
    await new Promise((resolve, reject) => app.close(err => err ? reject(err) : resolve()))
  }
  throw Error('未分配到浏览器可用的本机测试端口')
}

// Playwright reads the port from stdout. No extra HTTP request or private API.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { server } = await import('../server.mjs')
  const app = await listenLoopback(server)
  console.log(app.address().port)
}
