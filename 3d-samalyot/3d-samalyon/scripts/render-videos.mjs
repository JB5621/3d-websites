// Renders the site's video loops and posters from the GLB.
//   npm run dev            (in another terminal)
//   npm run render:videos  [-- --only id1,id2] [-- --preview]
import puppeteer from 'puppeteer-core'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const args = process.argv.slice(2)
const URL = process.env.RENDER_URL || 'http://127.0.0.1:5173/render.html'
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome'
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null
const preview = args.includes('--preview')
const OUT = path.resolve('public/media')
fs.mkdirSync(OUT, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--ignore-gpu-blocklist', '--use-angle=gl', '--enable-webgl'],
})
const page = await browser.newPage()
page.on('pageerror', (e) => console.error('page error:', e.message))
await page.goto(URL)
await page.waitForFunction(() => window.__renderReady, { timeout: 60000 })
const ids = (await page.evaluate(() => window.__render.shots)).filter((id) => !only || only.includes(id))

for (const id of ids) {
  const t0 = Date.now()
  const { frames } = await page.evaluate((id) => window.__render.setup(id), id)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `noctis-${id}-`))
  const n = preview ? 1 : frames
  for (let i = 0; i < n; i++) {
    const url = await page.evaluate((i) => window.__render.frame(i), i)
    fs.writeFileSync(path.join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'))
  }
  // Poster: frame 0, lightly compressed.
  run(['-y', '-i', path.join(dir, '0000.jpg'), '-q:v', '4', path.join(OUT, `${id}.jpg`)])
  if (!preview && frames > 1) {
    run([
      '-y', '-framerate', '30', '-i', path.join(dir, '%04d.jpg'),
      '-c:v', 'libx264', '-preset', 'slow', '-crf', id.startsWith('charter') ? '23' : '25',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(OUT, `${id}.mp4`),
    ])
  }
  fs.rmSync(dir, { recursive: true, force: true })
  const size = fs.existsSync(path.join(OUT, `${id}.mp4`)) ? (fs.statSync(path.join(OUT, `${id}.mp4`)).size / 1024).toFixed(0) + ' KB' : ''
  console.log(`${id}: ${n} frame(s) in ${((Date.now() - t0) / 1000).toFixed(1)} s ${size}`)
}
await browser.close()

function run(a) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...a], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + a.join(' '))
}
