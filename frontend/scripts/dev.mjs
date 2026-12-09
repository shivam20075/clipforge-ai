// Small dev server: rebuilds on change and reloads the browser.
import { createServer, request } from 'node:http'
import { readFile } from 'node:fs/promises'
import { watch } from 'node:fs'
import path from 'node:path'
import { build, root } from './build.mjs'

const port = Number(process.env.PORT) || 5173
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.otf': 'font/otf', '.svg': 'image/svg+xml', '.txt': 'text/plain' }
const clients = new Set()
let building = Promise.resolve()

const rebuild = () => (building = building
  .then(() => build({ dev: true }))
  .then(() => clients.forEach((c) => c.write('data: reload\n\n')))
  .catch((e) => console.error(e.message)))

await rebuild()
let timer
for (const target of ['src', 'public', 'index.html']) {
  watch(path.join(root, target), { recursive: true }, () => {
    clearTimeout(timer)
    timer = setTimeout(rebuild, 120)
  })
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
    res.write('\n')
    clients.add(res)
    req.on('close', () => clients.delete(res))
    return
  }
  if (url.pathname.startsWith('/api/')) {
    const apiPort = Number(process.env.API_PORT) || 8000
    const upstream = request({ host: '127.0.0.1', port: apiPort, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${apiPort}` } },
      (reply) => { res.writeHead(reply.statusCode, reply.headers); reply.pipe(res) })
    upstream.on('error', () => res.writeHead(502, { 'Content-Type': 'application/json' }).end('{"error":"The backend is not running."}'))
    req.pipe(upstream)
    return
  }
  await building
  const dist = path.join(root, 'dist')
  const file = path.join(dist, url.pathname === '/' ? 'index.html' : url.pathname)
  try {
    if (!file.startsWith(dist + path.sep)) throw new Error('outside dist')
    let body = await readFile(file)
    if (file.endsWith('index.html')) body = body.toString().replace('</body>', "<script>new EventSource('/__reload').onmessage=()=>location.reload()</script></body>")
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' })
    res.end(body)
  } catch {
    res.writeHead(404).end('Not found')
  }
}).listen(port, '127.0.0.1', () => console.log(`ClipForge AI running at http://localhost:${port}`))
