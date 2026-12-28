import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { KEY, LEVEL_1, openLevel, run, seed } from './helpers'

/** The headers from dist/_headers, the file Cloudflare Pages will serve: public/_headers plus the fingerprints the build adds. `vite preview` ignores that file, so the test adds them to every page itself. */
function siteHeaders(): Record<string, string> {
  const block = readFileSync('dist/_headers', 'utf8').split(/\n(?=\S)/).find((part) => part.startsWith('/*')) ?? ''
  return Object.fromEntries(
    block.split('\n').slice(1).filter((line) => /^\s+[A-Za-z-]+:/.test(line)).map((line) => [line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]),
  )
}

async function watch(page: Page) {
  const headers = siteHeaders()
  const outside: string[] = []
  const violations: string[] = []
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue()
    const response = await route.fetch()
    await route.fulfill({ response, headers: { ...response.headers(), ...headers } })
  })
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost:4173/') && !request.url().startsWith('blob:') && !request.url().startsWith('data:')) outside.push(request.url())
  })
  page.on('console', (message) => {
    if (/Content Security Policy|violates the following/i.test(message.text())) violations.push(message.text())
  })
  page.on('pageerror', (error) => violations.push(`page error: ${error.message}`))
  return { outside, violations }
}

test('the whole game runs under the real headers with no outside request, violation or cookie', async ({ page, context }) => {
  const seen = await watch(page)
  await seed(page)
  await openLevel(page, 1)
  await run(page, LEVEL_1)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  await page.goto('/#/learn')
  await page.goto('/#/learn/faq')
  await page.goto('/#/logbook')
  // Chrome's own save window cannot be used here, so the file goes the way the other browsers save it.
  await page.evaluate(() => Reflect.deleteProperty(window, 'showSaveFilePicker'))
  // Export saves a file from a blob: address; Import reads one. Both must work under the policy.
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export progress' }).click()
  expect((await download).suggestedFilename()).toBe('gitowl-progress.json')
  await page.getByRole('button', { name: /^Switch to (dark|light) theme$/ }).first().click()
  await page.reload()

  expect(seen.outside).toEqual([])
  expect(seen.violations).toEqual([])
  expect(await context.cookies()).toEqual([])
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([KEY])
  expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([])
  expect(await page.evaluate(() => navigator.serviceWorker?.controller ?? null)).toBeNull()
})

for (const [path, heading] of [['/', 'Learn git by fixing it.'], ['/404.html', 'Wrong folder.']])
  test(`the loading screen and its code pass the real headers on ${path}`, async ({ page }) => {
    const seen = await watch(page)
    let open = () => {}
    const gate = new Promise<void>((done) => { open = done })
    await page.route('**/assets/*.css', async (route) => {
      await gate
      await route.continue()
    })
    await page.goto(path, { waitUntil: 'commit' })
    // Styled by the page alone: the game's own styles are still on their way.
    await expect(page.locator('.boot-card')).toHaveCSS('position', 'absolute')
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBeTruthy()
    open()
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    expect(seen.violations).toEqual([])
    expect(seen.outside).toEqual([])
  })

test('the CSP really blocks an inline script and a remote script', async ({ page }) => {
  await watch(page)
  await page.goto('/')
  const result = await page.evaluate(
    () =>
      new Promise<{ inline: boolean; remote: boolean }>((resolve) => {
        const blocked: string[] = []
        document.addEventListener('securitypolicyviolation', (event) => blocked.push(event.violatedDirective))
        const inline = document.createElement('script')
        inline.textContent = 'window.__ranInline = true'
        document.head.append(inline)
        const remote = document.createElement('script')
        remote.src = 'https://example.com/x.js'
        document.head.append(remote)
        setTimeout(() => resolve({ inline: !(window as unknown as { __ranInline?: boolean }).__ranInline && blocked.length > 0, remote: blocked.some((name) => name.startsWith('script-src')) }), 500)
      }),
  )
  expect(result).toEqual({ inline: true, remote: true })
})
