import { expect, test, type Page } from '@playwright/test'
import { LEVEL_1, openLevel, PHONE, run, saved, seed } from './helpers'

test('level 1 end to end: a wrong answer, a hint, then the pass', async ({ page }) => {
  await seed(page)
  await openLevel(page, 1)

  await page.getByRole('button', { name: 'Check it' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Not yet' })).toContainText('Wrong tries cost nothing')
  await page.getByRole('button', { name: 'Back to terminal' }).click()

  await page.getByRole('button', { name: /^Hint/ }).click()
  await expect(page.getByText(/Step into the lit folder/)).toBeVisible()

  await run(page, LEVEL_1)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  const card = page.getByRole('dialog', { name: 'Level clear' })
  await expect(card).toContainText('2 of 3 stars')
  await expect(card).toContainText('+75 XP')

  const progress = await saved(page)
  expect(progress.levels[1]).toMatchObject({ passed: true, stars: 2, hintsUsed: 1, failedChecks: 1 })
  expect(progress.xp).toBe(75)
})

async function clearLevel1(page: Page) {
  await run(page, LEVEL_1)
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  await expect(page.getByRole('dialog', { name: 'Level clear' })).toBeVisible()
}

test('hints opened after the level is cleared cost no stars', async ({ page }) => {
  await seed(page)
  await openLevel(page, 1)
  await run(page, LEVEL_1)
  // Every goal is met but Check it is not pressed yet.
  await page.getByRole('button', { name: /^Hint/ }).click()
  await expect(page.getByRole('button', { name: /^Hint/ })).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('button', { name: /^Hint/ })).toContainText('0')
  await page.getByRole('button', { name: 'Check it' }).click()
  await page.getByRole('button', { name: 'See your stars' }).click()
  await expect(page.getByRole('dialog', { name: 'Level clear' })).toContainText('3 of 3 stars')
  expect((await saved(page)).levels[1]).toMatchObject({ passed: true, stars: 3, hintsUsed: 0 })
})

test('after the clear card is closed the bar leads to the next level', async ({ page }) => {
  await seed(page)
  await openLevel(page, 1)
  await clearLevel1(page)
  await page.keyboard.press('Escape')
  const next = page.getByRole('button', { name: 'Next level' })
  await expect(next).toBeFocused()
  await expect(page.getByRole('button', { name: 'See your stars' })).toBeVisible()
  // The stars stay reachable.
  await page.getByRole('button', { name: 'See your stars' }).click()
  await expect(page.getByRole('dialog', { name: 'Level clear' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(next).toBeFocused()
  await next.click()
  await expect(page).toHaveURL(/#\/level\/2/)
})

test('Mia’s note ticks the goals that are met, on a computer too', async ({ page }) => {
  await seed(page)
  await openLevel(page, 1)
  await run(page, LEVEL_1)
  await page.getByRole('button', { name: 'Mia’s note' }).click()
  await expect(page.getByRole('dialog').locator('li.is-met')).toHaveCount(1)
})

test('reload in the middle of a level keeps the record; on a computer Mia’s note opens only the first time', async ({ page }) => {
  await seed(page)
  await page.goto('/#/level/1')
  await expect(page.getByRole('dialog', { name: /Level 1, a note from Mia/ })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click()
  await page.getByRole('button', { name: /^Hint/ }).click()
  await run(page, 'cd projects')
  await page.reload()

  await expect(page.getByRole('textbox', { name: 'Command' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await saved(page)).levels[1]).toMatchObject({ started: true, passed: false, hintsUsed: 1 })
  // The terminal is a new attempt; the note is one tap away.
  await expect(page.getByRole('button', { name: 'Mia’s note' })).toBeVisible()
  await page.getByRole('button', { name: 'Mia’s note' }).click()
  await expect(page.getByRole('dialog')).toContainText('Attempt 2')
})

test('the theme follows the system until a choice is saved, then keeps the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await seed(page, null)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect((await saved(page))?.theme ?? null).toBeNull()

  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect((await saved(page)).theme).toBe('dark')
})

test('broken saved data starts fresh instead of crashing', async ({ page }) => {
  // Sixty page loads: more than the usual time in Firefox.
  test.slow()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const bad of ['{not json', '[]', 'null', '{"version":2,"xp":5}', '{"version":1,"levels":{"1":"x","9":{"passed":true}},"theme":"blue","xp":"many"}']) {
    await seed(page, bad)
    for (const hash of ['', '#/level/3', '#/logbook', '#/learn']) {
      // Seed, leave the app, then load the route fresh: the app must not get to rewrite the bad data first.
      await seed(page, bad)
      await page.goto('about:blank')
      await page.goto('/' + hash)
      await expect(page.locator('h1').first()).toBeVisible()
    }
  }
  expect(errors).toEqual([])
})

test('keyboard and links: one Tab stop for the level steps, and the install link opens a new tab', async ({ page }) => {
  await seed(page)
  await openLevel(page, 1)
  await page.getByRole('button', { name: /^Hint/ }).focus()
  const seen: string[] = []
  for (let press = 0; press < 5; press++) {
    await page.keyboard.press('Tab')
    seen.push((await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '')) ?? '')
    if (seen.at(-1)?.includes('Check it')) break
  }
  expect(seen.at(-1)).toContain('Check it')
  expect(seen.length).toBeLessThanOrEqual(4)

  await page.goto('/#/learn')
  await page.getByRole('tab', { name: /Set up your computer/ }).click()
  const link = page.getByRole('link', { name: /official/i }).first()
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', /noreferrer/)
})

test.describe('on a phone, 375 px wide', () => {
  test.use(PHONE)

  test('no page scrolls sideways', async ({ page }) => {
    await seed(page)
    const hashes = ['', '#/learn', '#/logbook', '#/privacy', '#/setup/terminal', '#/setup/github', ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((id) => `#/level/${id}`)]
    for (const hash of hashes) {
      await page.goto('/' + hash)
      await page.reload()
      const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(scroll, `${hash || '/'} is ${scroll}px wide in a ${client}px window`).toBeLessThanOrEqual(client)
    }
  })

  test('after the clear card is closed the foot leads to the next level', async ({ page }) => {
    await seed(page)
    await openLevel(page, 1)
    await clearLevel1(page)
    await page.keyboard.press('Escape')
    const next = page.getByRole('button', { name: 'Next level' })
    await expect(next).toBeFocused()
    await expect(page.getByRole('button', { name: 'See your stars' })).toBeVisible()
    await next.click()
    await expect(page).toHaveURL(/#\/level\/2/)
  })

  test('a sheet opened while the one before is still leaving stays open', async ({ page }) => {
    await seed(page)
    await page.goto('/#/level/1')
    await page.reload()
    // Open the picture at the very moment Mia's note steps back through history, a gap too short to hit by timing.
    await page.evaluate(() => {
      let tapped = false
      const tap = () => {
        if (!tapped) document.querySelector<HTMLButtonElement>('button.goal-picture')!.click()
        tapped = true
      }
      const back = history.back.bind(history)
      history.back = () => {
        back()
        tap()
      }
      // Newer browsers step back by naming the entry.
      const { navigation } = window as unknown as { navigation?: { traverseTo: (key: string) => unknown } }
      if (!navigation) return
      const traverseTo = navigation.traverseTo.bind(navigation)
      navigation.traverseTo = (key) => {
        const step = traverseTo(key)
        tap()
        return step
      }
    })
    const landed = page.evaluate(() => new Promise((done) => addEventListener('popstate', () => setTimeout(done, 100), { once: true })))
    await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click()
    await landed
    const close = page.getByRole('button', { name: 'Close the picture' })
    await expect(close).toBeVisible()
    // The back button still closes the sheet and stays on the level.
    await page.goBack()
    await expect(close).toBeHidden()
    await expect(page).toHaveURL(/#\/level\/1/)
  })

  test('one tap opens the picture while the command line has focus', async ({ page }) => {
    await seed(page)
    await openLevel(page, 1)
    await run(page, 'pwd')
    await page.locator('button.goal-picture').tap()
    await expect(page.getByRole('button', { name: 'Close the picture' })).toBeVisible()
  })

  test('branch labels that wrap in the graph are not cut off', async ({ page }) => {
    await seed(page)
    await openLevel(page, 16)
    await page.locator('button.goal-picture').click()
    await page.getByRole('tab', { name: 'Graph' }).click()
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll('.graph li')].filter((row) => [...row.querySelectorAll('.graph-refs')].some((refs) => refs.getBoundingClientRect().bottom > row.getBoundingClientRect().bottom + 1)).length,
        ),
      )
      .toBe(0)
    // Each dot stays level with its row.
    const off = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.graph li')].map((row) => row.getBoundingClientRect())
      return [...document.querySelectorAll('.graph circle')].map((dot) => {
        const box = dot.getBoundingClientRect()
        const middle = box.top + box.height / 2
        return Math.min(...rows.map((row) => Math.abs(middle - (row.top + row.height / 2))))
      })
    })
    expect(Math.max(...off)).toBeLessThan(2)
  })

  test('Check it shows once the last goal is met, and the picture sheet hands focus back', async ({ page }) => {
    await seed(page)
    await openLevel(page, 1)
    const open = page.locator('button.goal-picture')
    await open.focus()
    await expect(open).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Close the picture' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(open).toBeFocused()

    await run(page, LEVEL_1)
    await expect(page.getByRole('button', { name: 'Check it' })).toBeVisible()
  })
})


