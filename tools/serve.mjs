// node tools/serve.mjs [port]: serves web/ on this machine only.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, normalize, extname, sep } from 'node:path'
const root = fileURLToPath(new URL('../web', import.meta.url)), type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.png': 'image/png' }
export const serve = port => new Promise((ok, no) => {
  const s = createServer(async (q, r) => {
    try { const p = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (p !== root && !p.startsWith(root + sep)) throw 0; const f = p === root || p.endsWith(sep) ? join(root, 'index.html') : p, b = await readFile(f); r.writeHead(200, { 'content-type': type[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b) } catch { r.writeHead(404); r.end() }
  }); s.on('error', no); s.listen(port, '127.0.0.1', () => ok(s))
})
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(+(process.argv[2] || 8123)); console.log(`The Coconut King: http://localhost:${s.address().port}/`) }
