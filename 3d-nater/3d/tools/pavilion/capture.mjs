// Renders the four aligned reveal layers to tools/pavilion/out/pavilion-*.png
// (encode with tools/pavilion/encode.sh into public/images/).
// Requires the Vite dev server: `npm run dev`, then
//   node tools/pavilion/capture.mjs http://localhost:5173 [chrome-path]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const base = process.argv[2] || 'http://localhost:5173';
const chrome = process.argv[3] || '/usr/bin/google-chrome';
const outDir = path.resolve('tools/pavilion/out');
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto(`${base}/tools/pavilion/index.html`, { waitUntil: 'load' });
await page.waitForFunction('window.__pavilionReady === true', { timeout: 120000 });
for (const pass of (process.argv[4] || 'outline,materials,lighting,finished').split(',')) {
  const data = await page.evaluate((p) => window.renderPass(p), pass);
  fs.writeFileSync(path.join(outDir, `pavilion-${pass}.png`), Buffer.from(data.split(',')[1], 'base64'));
  console.log('rendered', pass);
}
console.log('annotations', JSON.stringify(await page.evaluate(() => window.projectPoints())));
await browser.close();
