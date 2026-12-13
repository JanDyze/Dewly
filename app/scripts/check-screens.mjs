// Walks every screen in demo mode (?mock) at phone size and saves screenshots to e2e-shots/.
// Needs the dev server (default http://localhost:5182) and Chrome or Edge. Run: npm run check
import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'

const BASE = process.env.BASE ?? 'http://localhost:5182'
const OUT = 'e2e-shots'
mkdirSync(OUT, { recursive: true })
const browsers = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
]
const executablePath = browsers.find((p) => existsSync(p))
// a fake camera (a moving test pattern) so the selfie camera can be walked through
const browser = await chromium.launch({ executablePath, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const errors = []

async function phone(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['camera'], ...opts })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && errors.push(`${page.url()}: ${m.text()}`))
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`))
  return page
}

const shot = (page, name, full = true) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full })

// the logo's entrance, frame by frame
{
  const page = await phone()
  await page.goto(`${BASE}/?mock`)
  for (const t of [150, 450, 800, 1200, 1700, 2250]) {
    await page.waitForTimeout(t - (t > 150 ? [150, 450, 800, 1200, 1700, 2250][[150, 450, 800, 1200, 1700, 2250].indexOf(t) - 1] : 0))
    await shot(page, `intro-${t}`, false)
  }
  await page.close()
}

const page = await phone({ reducedMotion: 'reduce' })
const visit = async (path, name, after) => {
  await page.goto(`${BASE}${path}`)
  await page.waitForTimeout(500)
  if (after) await after()
  await shot(page, name)
}
await visit('/?mock', 'today')
await visit('/shelf', 'shelf')
await visit('/routine', 'routine')
await visit('/settings', 'settings')
await visit('/progress', 'progress')
await visit('/shelf', 'product', async () => {
  await page.locator('.shelf-item').nth(1).click()
  await page.waitForTimeout(300)
})

// adding a product from a photo (demo mode reads a sample label; nothing is sent)
await page.goto(`${BASE}/products/new`)
await page.waitForTimeout(300)
await shot(page, 'product-new', false)
await page.locator('input[type=file]').first().setInputFiles('public/icon-512.png')
await page.getByText('Reading the label').waitFor()
await shot(page, 'product-reading', false)
await page.getByText('Filled in from the photo').waitFor()
await shot(page, 'product-filled')
await page.getByRole('button', { name: 'Add to shelf' }).click()
await page.waitForTimeout(500)
await shot(page, 'shelf-after-add')

// adding one by name, filled in from a web search (demo mode makes one up)
await page.goto(`${BASE}/products/new`)
await page.waitForTimeout(300)
await page.getByLabel(/^Name/).fill('Niacinamide 10% + Zinc 1%')
await page.getByLabel(/^Brand/).fill('Sample Skin')
await page.getByRole('button', { name: 'Look it up online', exact: true }).click()
await page.getByText('Searching online').waitFor()
await page.getByText('Filled in from the web').waitFor()
await shot(page, 'product-web')

// a routine suggested from the shelf, then used
await page.goto(`${BASE}/routine`)
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'Suggest a routine from my shelf' }).click()
await page.getByText('Your routine, from your shelf').waitFor()
await page.waitForTimeout(300)
await shot(page, 'routine-proposal', false)
await page.getByRole('button', { name: 'Use this routine' }).click()
await page.getByRole('button', { name: 'Replace', exact: true }).click()
await page.waitForTimeout(400)
await shot(page, 'routine-after')

// a progress selfie, then the compare slider
await page.goto(`${BASE}/progress`)
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'Take a selfie' }).click()
await page.locator('.cam video').waitFor()
await page.waitForFunction(() => document.querySelector('.cam-shutter') && !document.querySelector('.cam-shutter').disabled)
await page.waitForTimeout(300)
await shot(page, 'selfie-camera', false)
await page.getByRole('button', { name: 'Line up' }).click()
await page.getByRole('button', { name: 'Take the photo' }).click()
await page.getByText('Keep this one?').waitFor()
await shot(page, 'selfie-taken', false)
await page.getByRole('button', { name: 'Use photo' }).click()
await page.getByText('Today’s selfie is in').waitFor()
await page.waitForTimeout(300)
await shot(page, 'progress-after')

// ticking a routine step
await page.goto(`${BASE}/`)
await page.waitForTimeout(400)
await page.locator('.step').nth(2).click()
await page.waitForTimeout(300)
await shot(page, 'today-after-tick')

const dark = await phone({ colorScheme: 'dark', reducedMotion: 'reduce' })
await dark.goto(`${BASE}/?mock`)
await dark.waitForTimeout(500)
await shot(dark, 'today-dark')
await dark.goto(`${BASE}/shelf`)
await dark.waitForTimeout(500)
await shot(dark, 'shelf-dark')

const fresh = await phone({ reducedMotion: 'reduce' })
await fresh.goto(`${BASE}/?mock=new`)
await fresh.waitForTimeout(500)
await shot(fresh, 'today-new')
// two products by hand, then Today offers to build the routine
for (const name of ['Gentle Gel Cleanser', 'Daily SPF 50']) {
  await fresh.getByRole('button', { name: 'Add a product' }).click()
  await fresh.waitForTimeout(300)
  await fresh.getByLabel(/^Name/).fill(name)
  await fresh.locator('.chip', { hasText: name.includes('SPF') ? 'Sunscreen' : 'Cleanser' }).click()
  await fresh.getByRole('button', { name: 'Add to shelf' }).click()
  await fresh.waitForTimeout(400)
}
await fresh.getByRole('link', { name: 'Today' }).click()
await fresh.waitForTimeout(400)
await shot(fresh, 'today-build')

await fresh.goto(`${BASE}/?mock=off`)
await fresh.waitForTimeout(800)
await shot(fresh, 'auth', false)

await browser.close()
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no console errors')
