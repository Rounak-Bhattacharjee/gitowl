import { expect, test } from '@playwright/test'
import { KEY, openLevel, run, saved, seed } from './helpers'

/** A solving route for Rookie levels 2 to 8 in Git Bash. Level 1 is played in game.e2e.ts. */
const routes: Record<number, string[]> = {
  2: ['mkdir notes', 'echo "Team notes" > notes/README.md', 'touch notes/todo.md', 'mv ideas.txt notes/', 'rm brief.md'],
  3: ['cd projects/juniper-bakery', 'git init', 'git add .', 'git commit -m "Start"'],
  4: ['git add index.html style.css', 'git commit -m "Add menu link"'],
  5: ['git switch -c pricing', 'git add .', 'git commit -m "Add pricing"'],
  6: ['git branch signup', 'git reset --hard HEAD~2'],
  7: ['git switch main', 'git merge pricing'],
  8: ['git remote add origin https://github.com/juniper-studio/juniper-bakery.git', 'git push -u origin newsletter'],
}

for (const [id, commands] of Object.entries(routes)) {
  test(`Rookie level ${id} plays through`, async ({ page }) => {
    await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
    await openLevel(page, Number(id))
    for (const command of commands) await run(page, command)
    await page.getByRole('button', { name: 'Check it' }).click()
    await page.getByRole('button', { name: 'See your stars' }).click()
    await expect(page.getByRole('dialog', { name: 'Level clear' })).toBeVisible()
    expect((await saved(page)).levels[id]).toMatchObject({ passed: true, stars: 3 })
  })
}

test('a level can be passed with the keyboard alone', async ({ page }) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: {} })
  await page.goto('/#/level/1')
  // No reload after this: Mia's note opens by itself only on the first visit.
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Start' })).toBeFocused()
  await page.keyboard.press('Enter')
  const input = page.getByRole('textbox', { name: 'Command' })
  await input.focus()
  await page.keyboard.type('cd projects/juniper-bakery/docs')
  await page.keyboard.press('Enter')
  const check = page.getByRole('button', { name: 'Check it' })
  await expect(check).toBeVisible()
  for (let press = 0; press < 30 && !(await check.evaluate((element) => element === document.activeElement)); press++) await page.keyboard.press('Tab')
  await expect(check).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'See your stars' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Level clear' })).toBeVisible()
})

test('with reduced motion nothing keeps moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seed(page)
  for (const hash of ['', '#/learn', '#/logbook', '#/privacy', '#/setup/terminal', '#/level/1', '#/level/12', '#/nope']) {
    await page.goto('/' + hash)
    await page.reload()
    await expect(page.locator('h1').first()).toBeAttached()
    // Anything still running after a quarter of a second is movement the player asked not to see.
    await expect
      .poll(() => page.evaluate(() => document.getAnimations().filter((each) => {
        const timing = each.effect!.getComputedTiming()
        return each.playState === 'running' && Number(timing.duration) * Number(timing.iterations) > 250
      }).length), { message: hash || '/' })
      .toBe(0)
  }
})

test('a hostile progress file is refused or cleaned', async ({ page }) => {
  await seed(page, null)
  await page.goto('/#/logbook')
  const pick = (body: string) => page.locator('input[type=file]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(body) })
  const message = page.getByRole('status').filter({ hasText: /\S/ })

  for (const body of ['{{{', '[]', '{"version":99}', 'x'.repeat(200_000)]) {
    await pick(body)
    await expect(message).toContainText('Nothing changed')
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull()
  }

  await pick('{"version":1,"xp":1e12,"streak":1e12,"shell":"<img src=x onerror=window.__ran=1>","host":"evil","__proto__":{"ran":1},"levels":{"1":{"passed":true,"stars":99,"startedAt":"x"},"999":{"passed":true}}}')
  await expect(message).toContainText('Imported.')
  // The game writes the file to storage a moment after it shows the result.
  await expect.poll(() => saved(page)).not.toBeNull()
  const kept = await saved(page)
  expect(kept).toMatchObject({ xp: 1700, streak: 36500, shell: null, host: null })
  expect(Object.keys(kept.levels)).toEqual(['1'])
  expect(kept.levels[1]).toMatchObject({ stars: 3, startedAt: null })
  expect(await page.evaluate(() => (window as unknown as { __ran?: number }).__ran)).toBeUndefined()
})

test('Back from another page puts the homepage where it was left, not cut short by the shorter page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await seed(page, null)
  await page.goto('/')
  const y = () => page.evaluate(() => Math.round(scrollY))
  // From the footer, by its link. The page may still be arriving, so scroll until it is all there.
  await expect.poll(async () => {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    return y()
  }).toBeGreaterThan(2000)
  await page.waitForTimeout(200)
  const bottom = await y()
  await page.locator('footer a[href="#/privacy"]').first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/privacy/i)
  await page.goBack()
  await expect.poll(y).toBe(bottom)
  // From the middle, by the address, and Forward then Back again.
  await page.evaluate(() => scrollTo(0, 1200))
  await expect.poll(y).toBe(1200)
  // The browser tells the page about a scroll on the next frame. No player leaves faster than that.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  await page.evaluate(() => (location.hash = '#/learn'))
  await expect.poll(y).toBe(0)
  await page.goBack()
  await expect.poll(y).toBe(1200)
  // A link home still starts at the top.
  await page.evaluate(() => (location.hash = '#/logbook'))
  await page.getByRole('link', { name: 'GitOwl home' }).first().click()
  await expect.poll(y).toBe(0)
})

test('on desktop the progress message starts under Export and never widens the buttons', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await seed(page, null)
  await page.goto('/#/logbook')
  const card = page.locator('.lb-safe')
  const text = card.locator('.lb-safe-copy p').first()
  const before = (await text.boundingBox())!.width
  // On screen first, so the result line does not scroll the page while it is measured.
  await card.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  // The longest message there is: the refused file.
  await card.locator('input[type=file]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from('[]') })
  const message = card.getByRole('status')
  await expect(message).toContainText('Nothing changed')
  const exportBox = (await card.getByRole('button', { name: 'Export progress' }).boundingBox())!
  const erase = (await card.getByRole('button', { name: 'Erase progress' }).boundingBox())!
  const box = (await message.boundingBox())!
  expect(Math.abs(box.x - exportBox.x)).toBeLessThanOrEqual(1)
  expect(box.y).toBeGreaterThanOrEqual(exportBox.y + exportBox.height)
  expect(box.x + box.width).toBeLessThanOrEqual(erase.x + erase.width + 1)
  expect((await text.boundingBox())!.width).toBe(before)
})
