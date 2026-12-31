// Local preview only. Serve the game output and no other part of the checkout.
import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {realpath, stat} from 'node:fs/promises'
import {extname, resolve, sep} from 'node:path'
import {pipeline} from 'node:stream/promises'
const root = await realpath(process.env.WATA6_WEB_DIR || process.env.PELICAN_WEB_DIR || 'web')
const port = Number(process.env.PORT || 48694)
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.json':'application/json', '.txt':'text/plain; charset=utf-8',
  '.jpg':'image/jpeg', '.png':'image/png', '.webp':'image/webp',
  '.m4a':'audio/mp4', '.mp4':'video/mp4', '.bin':'application/octet-stream'
}
const server = createServer(async (req, res) => {
  function end(status) { res.writeHead(status); res.end() }
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return end(405)
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = await realpath(resolve(root, '.' + (path === '/' ? '/index.html' : path)))
    const type = types[extname(file)]
    if (!file.startsWith(root + sep) || !type) return end(404)
    const info = await stat(file)
    if (!info.isFile()) return end(404)
    const size = info.size
    let start = 0, endByte = size - 1
    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
    if (range) {
      start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
      if (range[1] && range[2]) endByte = Math.min(endByte, Number(range[2]))
      if (start > endByte) {
        res.setHeader('Content-Range', 'bytes */' + size)
        return end(416)
      }
      res.setHeader('Content-Range', 'bytes ' + start + '-' + endByte + '/' + size)
    }
    res.writeHead(range ? 206 : 200, {
      'Content-Type':type, 'X-Content-Type-Options':'nosniff', 'Cache-Control':'no-cache',
      'Accept-Ranges':'bytes', 'Content-Length':endByte - start + 1
    })
    if (req.method === 'HEAD' || !size) return res.end()
    await pipeline(createReadStream(file, {start, end:endByte}), res)
  } catch (error) {
    if (res.headersSent) res.destroy()
    else end(error instanceof URIError ? 400 : 404)
  }
})
server.listen(port, '127.0.0.1', () => console.log('WATA6  http://127.0.0.1:' + server.address().port + '/'))
