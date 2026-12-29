// Runs a picture tool on a GitHub machine and fetches the result: node tools/ci.mjs "--views=title,beach --q=0" [tool] [folder]
// Uses the git login of this computer; the token is never shown.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const home = fileURLToPath(new URL('..', import.meta.url)), [args = '', tool = 'shoot', out = 'shots/ci'] = process.argv.slice(2)
const key = execFileSync('git', ['credential', 'fill'], { input: 'protocol=https\nhost=github.com\n\n', env: { ...process.env, GCM_INTERACTIVE: 'never', GIT_TERMINAL_PROMPT: '0' } }).toString().match(/^password=(.*)$/m)[1].trim()
const api = async (path, o = {}) => { for (let n = 0; ; n++) { try { const r = await fetch('https://api.github.com/repos/kblood/CoconutKing/' + path, { ...o, headers: { authorization: 'Bearer ' + key, accept: 'application/vnd.github+json', 'user-agent': 'pictures' } }); if (r.ok) return r; if (r.status < 500 || n > 3) throw Object.assign(new Error(path + ' ' + r.status + ' ' + (await r.text()).slice(0, 300)), { stop: true }) } catch (e) { if (e.stop || n > 3) throw e } await new Promise(r => setTimeout(r, 4000)) } }
const wait = s => new Promise(r => setTimeout(r, s * 1000)), t0 = new Date(Date.now() - 20000).toISOString()
await api('actions/workflows/pictures.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { args, tool } }) })
let run; for (let i = 0; i < 130; i++) {
  await wait(run ? 12 : 5); run = run ? await (await api('actions/runs/' + run.id)).json() : (await (await api('actions/runs?event=workflow_dispatch&per_page=10&created=>' + t0)).json()).workflow_runs.filter(r => Date.parse(r.created_at) > Date.parse(t0)).at(0)
  if (run?.status === 'completed') break
}
console.log('run', run.id, run.conclusion)
const job = (await (await api(`actions/runs/${run.id}/jobs`)).json()).jobs[0], log = await (await api(`actions/jobs/${job.id}/logs`)).text()
const lines = log.split('\n').map(l => l.replace(/^\S+Z /, '').trimEnd()), a = lines.findIndex(l => /Run node "tools/.test(l)), b = lines.findIndex((l, i) => i > a && /upload-artifact/.test(l)); console.log(lines.slice(a, b < 0 ? undefined : b).filter(l => l && !/^##\[|^  |^env:/.test(l)).join('\n').slice(0, 9000))
const art = (await (await api(`actions/runs/${run.id}/artifacts`)).json()).artifacts[0]; if (!art) process.exit(1)
const dir = join(home, out); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'all.zip'), Buffer.from(await (await api(`actions/artifacts/${art.id}/zip`)).arrayBuffer()))
execFileSync(process.platform === 'win32' ? 'C:/Windows/System32/tar.exe' : 'bsdtar', ['-xf', 'all.zip'], { cwd: dir }); rmSync(join(dir, 'all.zip')); process.exit(run.conclusion === 'success' ? 0 : 1)
