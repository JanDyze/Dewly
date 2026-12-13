// Draws Dewly's PNG icons (home screen, favicon, maskable) from the butterfly in src/components/Logo.tsx,
// using Chrome to render. Run after changing the logo: npm run icons
import { chromium } from 'playwright-core'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const src = readFileSync(new URL('../src/components/Logo.tsx', import.meta.url), 'utf8')
const upper = src.match(/upper: '([^']+)'/)[1]
const lower = src.match(/lower: '([^']+)'/)[1]

/** The butterfly on cream. `scale` is how much of the square it fills; `round` rounds the corners. */
const svg = (size, scale, round) => {
  const w = 120 * scale
  const tx = (120 - w) / 2
  // the wings fill y 11–89 of their 0–100 box, so centring the box centres the butterfly
  const ty = (120 - w * (100 / 120)) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">
  <defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3bda7"/><stop offset="1" stop-color="#e7a084"/></linearGradient>
  <radialGradient id="bg" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#fdf6ef"/><stop offset="1" stop-color="#f8ebdf"/></radialGradient></defs>
  <rect width="120" height="120" rx="${round ? 27 : 0}" fill="url(#bg)"/>
  <g transform="translate(${tx} ${ty}) scale(${scale})">
    <path d="${upper}" fill="url(#w)"/><path d="${lower}" fill="#f0b9a3"/>
    <g transform="matrix(-1 0 0 1 120 0)"><path d="${upper}" fill="url(#w)"/><path d="${lower}" fill="#f0b9a3"/></g>
  </g></svg>`
}

const out = [
  ['public/icon-192.png', 192, 0.72, false],
  ['public/icon-512.png', 512, 0.72, false],
  ['public/icon-maskable-512.png', 512, 0.56, false], // inside the maskable safe circle
  ['public/apple-touch-icon.png', 180, 0.7, false], // iOS rounds the corners itself
  ['public/favicon-32.png', 32, 0.86, true],
]

const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => existsSync(p))
const browser = await chromium.launch({ executablePath: exe })
const page = await browser.newPage()
for (const [file, size, scale, round] of out) {
  await page.setViewportSize({ width: Math.max(size, 200), height: Math.max(size, 200) })
  await page.setContent(`<html><body style="margin:0;background:transparent;line-height:0">${svg(size, scale, round)}</body></html>`)
  await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
  console.log('wrote', file)
}
await browser.close()

// the SVG favicon is the same drawing, kept as vector
writeFileSync(new URL('../public/favicon.svg', import.meta.url), svg(120, 0.86, true).replace('<svg ', '<svg role="img" aria-label="Dewly" ') + '\n')
console.log('wrote public/favicon.svg')
