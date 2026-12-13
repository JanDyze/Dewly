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
const browser = await chromium.launch({ executablePath })
const errors = []

async function phone(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...opts })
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
await visit('/check-in', 'checkin')
await visit('/journal', 'journal')
await visit('/journal?view=photos', 'journal-photos')
await visit('/journal?view=trends', 'journal-trends', async () => {
  const box = page.locator('.chart svg').first()
  const b = await box.boundingBox()
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.4)
  await page.waitForTimeout(100)
})
await visit('/compare', 'compare-day')
await visit('/compare', 'compare-month', async () => page.getByRole('button', { name: 'Month', exact: true }).click())
await visit('/compare', 'compare-sides', async () => {
  await page.getByRole('button', { name: 'Week', exact: true }).click()
  await page.getByRole('button', { name: 'Side by side' }).click()
})
await visit('/care', 'care-routine')
await visit('/care?tab=shelf', 'care-shelf')
await visit('/care?tab=shelf', 'product', async () => {
  await page.locator('.product').nth(1).click()
  await page.waitForTimeout(300)
})
await visit('/settings', 'settings')
const days = await page.evaluate(() => [...document.querySelectorAll('a')].length)
console.log('links on settings', days)
await visit('/journal', 'day', async () => {
  await page.locator('.entry').first().click()
  await page.waitForTimeout(300)
})

// an AI look on a day and on a comparison (demo mode makes a sample look; nothing is sent)
await page.getByRole('button', { name: 'Look with AI' }).click()
await page.locator('.ai-card .pill').first().waitFor()
await page.locator('.ai-card').scrollIntoViewIfNeeded()
await shot(page, 'day-ai')
await visit('/compare', 'compare-ai', async () => {
  await page.getByRole('button', { name: 'Month', exact: true }).click()
  await page.getByRole('button', { name: 'Look with AI' }).click()
  await page.locator('.ai-card .pill').first().waitFor()
})

// toggling a routine step and saving a check-in in demo mode
await page.goto(`${BASE}/`)
await page.waitForTimeout(400)
await page.locator('.step').nth(2).click()
await page.goto(`${BASE}/check-in`)
await page.waitForTimeout(300)
await page.getByRole('button', { name: 'Good', exact: true }).click()
await page.getByRole('group', { name: 'Breakouts' }).getByRole('button', { name: 'Slight' }).click()
await page.getByRole('button', { name: 'Save check-in' }).click()
await page.waitForTimeout(600)
await shot(page, 'today-after-checkin')

const dark = await phone({ colorScheme: 'dark', reducedMotion: 'reduce' })
await dark.goto(`${BASE}/?mock`)
await dark.waitForTimeout(500)
await shot(dark, 'today-dark')
await dark.goto(`${BASE}/compare`)
await dark.waitForTimeout(500)
await shot(dark, 'compare-dark')

const fresh = await phone({ reducedMotion: 'reduce' })
await fresh.goto(`${BASE}/?mock=new`)
await fresh.waitForTimeout(500)
await shot(fresh, 'onboarding-1', false)
await fresh.getByRole('button', { name: 'Begin' }).click()
await fresh.getByRole('button', { name: 'Continue' }).click()
await shot(fresh, 'onboarding-3', false)
await fresh.getByRole('button', { name: 'Continue' }).click()
await shot(fresh, 'onboarding-4', false)
await fresh.getByRole('button', { name: 'Later' }).click()
await fresh.waitForTimeout(400)
await shot(fresh, 'today-new')

await fresh.goto(`${BASE}/?mock=off`)
await fresh.waitForTimeout(800)
await shot(fresh, 'auth', false)

await browser.close()
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no console errors')
