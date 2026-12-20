import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const base = path.resolve('out'),
  content = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.json': 'application/json',
    '.html': 'text/html;charset=utf-8',
    '.png': 'image/png',
    '.woff': 'font/woff',
    '.webmanifest': 'application/manifest+json',
  }
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    const file = path.resolve(base, '.' + (url.pathname === '/' ? '/index.html' : url.pathname))
    if (!file.startsWith(base + path.sep)) throw Error()
    const page = await readFile(file)
    res.setHeader('Content-Type', content[path.extname(file)] || 'application/octet-stream')
    if (url.pathname === '/source.json') return res.end('{"format":"snapshot"}')
    res.end(page)
  } catch {
    res.writeHead(404)
    res.end('Missing')
  }
})
server.listen(4037, '127.0.0.1', () => console.log('http://127.0.0.1:4037'))
