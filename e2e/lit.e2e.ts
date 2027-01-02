import { expect, test, type Page } from '@playwright/test'
import { openLevel, run, seed } from './helpers'

const passed = { started: true, passed: true, failedChecks: 0, hintsUsed: 0, stars: 3, goalsMet: 2, goalsTotal: 2, metGoals: [0, 1], startedAt: null, passedAt: null, attempts: 1 }
const begin = async (page: Page, level: number) => {
  await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: { 1: passed, 2: passed, 3: passed } })
  await openLevel(page, level)
}
const hint = (page: Page) => page.locator('.hint-button').click()

test.describe('what a hint lights up', () => {
  test.use({ viewport: { width: 1366, height: 650 } })

  test('only the light moves, never the row it lights', async ({ page }) => {
    await begin(page, 1)
    await page.locator('.hint-button').waitFor()
    // Every frame from the press until the light has settled: where the names stand, and which layers move.
    const seen = await page.evaluate(async () => {
      const places = new Set<string>(), moving = new Set<string>()
      document.querySelector<HTMLButtonElement>('.hint-button')!.click()
      const end = performance.now() + 1200
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame)
        const row = document.querySelector('.view .is-focus')
        if (!row) continue
        const name = row.querySelector('.row-name')!.getBoundingClientRect()
        places.add(`${name.x.toFixed(1)} ${name.y.toFixed(1)}`)
        for (const each of document.querySelector('.view')!.getAnimations({ subtree: true })) {
          const effect = each.effect as KeyframeEffect
          if (each instanceof CSSAnimation && Number(effect.getComputedTiming().duration) > 0) moving.add(`${each.animationName} ${effect.pseudoElement}`)
        }
      }
      return { places: places.size, moving: [...moving] }
    })
    expect(seen).toEqual({ places: 1, moving: ['mark-sweep ::before'] })
  })

  test('comes into view in a low window, and the hint can be read', async ({ page }) => {
    await begin(page, 4)
    await run(page, 'git add index.html style.css')
    await hint(page)
    const view = page.locator('.view')
    await expect(page.locator('.zone.is-focus')).toHaveCount(2)
    // The pointer has its own room: after the name, before the count, never on the panel's edge.
    const room = await page.locator('.zone-staging').evaluate((zone) => {
      const title = zone.querySelector('h3')!, mark = getComputedStyle(title, '::before'), count = zone.querySelector('.zone-head small')!.getBoundingClientRect().left
      const from = parseFloat(mark.left), name = title.getBoundingClientRect()
      return { after: from - name.width, before: count - name.left - from - parseFloat(mark.width) }
    })
    expect(room.after).toBeGreaterThanOrEqual(8)
    expect(room.before).toBeGreaterThanOrEqual(8)
    // The first one whole, and the second one's name.
    const inside = (selector: string) => view.evaluate((box, name) => {
      const edge = box.getBoundingClientRect(), part = box.querySelector(name)!.getBoundingClientRect()
      return part.top >= edge.top - 1 && part.bottom <= edge.bottom + 1
    }, selector)
    await expect.poll(() => inside('.zone-staging')).toBe(true)
    await expect.poll(() => inside('.zone-commits h3')).toBe(true)
    const words = await page.locator('.tip').evaluate((tip) => {
      const box = tip.getBoundingClientRect(), text = tip.querySelector('.tip-body p')!.getBoundingClientRect()
      return text.height > 0 && text.top >= box.top && text.bottom <= box.bottom
    })
    expect(words).toBe(true)
  })

  test('with reduced motion it is simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await begin(page, 4)
    await hint(page)
    await expect(page.locator('.zone.is-focus')).toBeVisible()
    expect(await page.evaluate(() => document.querySelector('.view')!.getAnimations({ subtree: true }).filter((each) => each instanceof CSSAnimation && each.animationName.startsWith('mark')).length)).toBe(0)
  })
})

test('the next goal stands on the terminal, and stays there in full screen', async ({ page }) => {
  await begin(page, 4)
  const strip = page.locator('.term .goal-strip')
  await expect(strip).toContainText('index.html and style.css are saved in a new commit')
  await page.getByRole('button', { name: 'Full screen' }).click()
  await expect(strip).toBeVisible()
})

for (const height of [650, 768, 900])
  test(`the hint's buttons stand under its words, in line with them, in a window ${height} high`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height })
    await begin(page, 4)
    await hint(page)
    for (let at = 1; at <= 3; at++) {
      await expect(page.locator('.tip h3')).toHaveText(`Hint ${at} of 3`)
      const box = await page.locator('.tip').evaluate((card) => {
        const of = (name: string) => card.querySelector(name)!.getBoundingClientRect()
        const edge = card.getBoundingClientRect(), row = of('.tip-foot'), first = of('.tip-foot button'), words = of('.tip-body p')
        return { inLine: Math.abs(first.left - words.left) < 1, below: first.top >= of('.tip-body').bottom, inside: row.bottom <= edge.bottom, bulb: of('.tip-badge').width > 0, height: Math.round(first.height) }
      })
      // The command line under the hint stays whole.
      expect(await page.locator('.term').evaluate((term) => term.querySelector('.term-input')!.getBoundingClientRect().bottom <= term.getBoundingClientRect().bottom && term.scrollHeight <= term.clientHeight + 1)).toBe(true)
      expect(box).toEqual({ inLine: true, below: true, inside: true, bulb: true, height: 40 })
      if (at < 3) await page.locator('.tip-next').click()
    }
  })

test.describe('on the narrowest phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true })
  test('the terminal buttons stay in one row, off the output, and the words are whole', async ({ page }) => {
    await seed(page, { version: 1, setupDone: true, shell: 'powershell', levels: Object.fromEntries([1, 2, 3, 4, 5, 6].map((id) => [id, passed])) })
    await openLevel(page, 7)
    const at = await page.evaluate(() => {
      const of = (name: string) => [...document.querySelectorAll(name)].map((each) => each.getBoundingClientRect())
      const row = of('.term-bar b, .term-change, .term-tools button').map((box) => Math.round(box.top + box.height / 2))
      return { spread: Math.max(...row) - Math.min(...row), onOutput: of('.term-tools button').some((box) => box.bottom > of('.term-screen')[0].top + 1), cut: of('.words button')[0].bottom > of('.term')[0].bottom }
    })
    expect(at.spread).toBeLessThan(4)
    expect(at).toMatchObject({ onOutput: false, cut: false })
  })
  test('a folder keeps its arrow at the end of its row', async ({ page }) => {
    await seed(page, { version: 1, setupDone: true, shell: 'gitbash', levels: { 1: passed } })
    await openLevel(page, 2)
    await page.locator('.level-foot button').filter({ hasText: 'Hint' }).click()
    await page.getByRole('button', { name: 'Show in Picture' }).click()
    await expect(page.locator('button.row.is-focus')).toBeVisible()
    const off = await page.locator('button.row').evaluateAll((rows) => rows.map((row) => {
      const box = row.getBoundingClientRect(), arrow = row.querySelector('.row-chevron')!.getBoundingClientRect()
      return box.right - arrow.right < 8 && Math.abs(arrow.top + arrow.height / 2 - box.top - box.height / 2) < 3
    }))
    expect(off.length).toBeGreaterThan(0)
    expect(off).not.toContain(false)
  })
})
