import { test as base, expect, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { AxeBuilder } from '@axe-core/playwright'
import { languages } from '../src/locale.ts'
import { keys } from '../src/storage.ts'
import { messages } from '../src/messages.ts'
import { installAudioMeter } from './audioMeter.ts'

const test = base.extend<{ quiet: void }>({
  quiet: [
    async ({ page }, use) => {
      const issues: string[] = []
      await page.addInitScript(installAudioMeter)
      page.on('console', (message) => {
        if (['warning', 'error'].includes(message.type())) issues.push(message.text())
      })
      page.on('pageerror', (error) => issues.push(error.message))
      page.on('requestfailed', (request) =>
        issues.push(request.url() + ' ' + request.failure()?.errorText),
      )
      page.on('response', (response) => {
        if (response.status() >= 400) issues.push(response.status() + ' ' + response.url())
      })
      await use()
      expect(issues).toEqual([])
    },
    { auto: true },
  ],
})

async function capture(page: Page, name: string) {
  if (test.info().project.name !== 'chromium') return
  await writeFile(test.info().outputPath(name + '.html'), await page.content())
}
async function accessible(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    result.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
  ).toEqual([])
}

async function pick(page: Page, region: 'header' | '.log', name: string) {
  await page.locator(region).getByRole('combobox').click()
  const option = page.getByRole('option', { name, exact: true })
  await option.click({ timeout: 3500 })
  await expect(page.getByRole('listbox')).toHaveCount(0)
}

async function fit(page: Page, width: number, height: number) {
  const result = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
    overflow: [...document.querySelectorAll('button,h1,h2,.dial,.brand,.panel,main,.timer,.tools')]
      .filter((e) => {
        const rect = e.getBoundingClientRect()
        return (
          rect.width &&
          (rect.left < -1 || rect.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2)
        )
      })
      .map((e) => [e.className, e.textContent]),
  }))
  expect(result).toEqual({ width, height, overflow: [] })
}

for (const [width, height, locale] of [
  [390, 844, 'ja'],
  [820, 1000, 'nl'],
  [1366, 860, 'en-US'],
] as const) {
  test.describe(locale, () => {
    test.use({ viewport: { width, height }, locale, hasTouch: width < 1000 })
    test('lesson, filter, undo, resume, finish and switch languages', async ({ page }) => {
      const t = messages[locale]
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const key = page.getByRole('button', { name: new RegExp('^' + t.correct) })
      const missed = page.getByRole('button', { name: new RegExp('^' + t.missed) })
      const rows = page.locator('.answer')
      await page.goto('./')
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await expect(page.getByText(t.empty)).toBeVisible()
      await expect(page.locator('.finish')).toBeDisabled()
      await fit(page, width, height)
      await capture(page, 'empty')
      if (width < 1000) await key.tap()
      else await key.click()
      await expect(rows).toHaveCount(1)
      await expect(page.locator('#accuracy')).toHaveText('100%')
      await missed.click()
      await expect(rows).toHaveCount(2)
      await button(t.pause).click()
      await expect(button(t.resume)).toBeVisible()
      await pick(page, '.log', t.missed)
      await expect(rows).toHaveCount(1)
      await expect(rows).toContainText(t.missed)
      await button(t.undo).click()
      await pick(page, '.log', t.missed)
      await expect(page.getByText(t.noMatch)).toBeVisible()
      await button(t.reset).click()
      await missed.click()
      await expect(rows).toHaveCount(2)
      await page.reload()
      await expect(rows).toHaveCount(2)
      await expect(page.locator('#accuracy')).toHaveText('50%')
      await fit(page, width, height)
      await capture(page, 'active')
      await page.locator('.finish').click()
      await expect(page.getByText(t.practice)).toBeVisible()
      await page.keyboard.press('2')
      await page.keyboard.press('Escape')
      await expect(rows).toHaveCount(2)
      await page.locator('.finish').click()
      await capture(page, 'summary')
      await button(t.done).click()
      await page.reload()
      await expect(rows).toHaveCount(0)
      await button(t.history).click()
      await page.locator('summary').click()
      await expect(page.getByRole('dialog')).toContainText('50%')
      await capture(page, 'history')
      await button(t.clear).click()
      await button(t.clear).click()
      await expect(page.getByText(t.historyEmpty)).toBeVisible()
      await button(t.close).click()
      for (const language of ['ja', 'nl', 'en-US', 'auto'] as const) {
        await pick(
          page,
          'header',
          language === 'auto' ? messages['en-US'].auto : languages[language],
        )
        const selected = language === 'auto' ? locale : language
        await expect(page.locator('h1')).toHaveText(messages[selected].current)
        await page.reload()
        await expect(page.locator('html')).toHaveAttribute('lang', selected)
        await page.locator('header').getByRole('combobox').click()
        await expect(page.getByRole('option', { selected: true })).toHaveText(
          language === 'auto' ? t.auto : languages[language],
        )
        await page.keyboard.press('Escape')
      }
    })
  })
}

test('legacy scores, cooldown, keyboard choices, settings and paging', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'actionStack',
      JSON.stringify(['wrong', ...Array(8).fill('correct'), 'wrong']),
    )
    localStorage.setItem('correctCount', '8')
    localStorage.setItem('wrongCount', '1')
    localStorage.setItem('isDarkMode', 'true')
  })
  await page.goto('./')
  const counter = page.locator('.counter')
  await expect(counter).toHaveText('9')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night')
  await page.getByText('Older').click()
  await expect(page.locator('.answer')).toHaveCount(1)
  await page.keyboard.press('g')
  await page.keyboard.press('g')
  await page.keyboard.press('b')
  await expect(counter).toHaveText('11')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Dark mode').uncheck()
  const sound = page.getByRole('checkbox', { name: 'Sound effects' })
  await sound.check()
  const volume = page.getByRole('spinbutton')
  await volume.fill('99')
  await volume.press('ArrowLeft')
  await volume.press('Tab')
  await expect(page.getByRole('slider')).toHaveValue('99')
  await sound.uncheck()
  await capture(page, 'settings')
  await page.getByRole('dialog').getByText('Keyboard shortcuts').click()
  await page.getByRole('button', { name: 'G', exact: true }).click()
  await capture(page, 'keys')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await page.getByRole('button', { name: 'Lock scrolling' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/locked/)
  await page.keyboard.press('g')
  await expect(counter).toHaveText('11')
  await page.keyboard.press('2')
  await expect(counter).toHaveText('12')
  await page.getByRole('button', { name: 'How to use' }).click()
  await capture(page, 'guide')
})

test('blocked storage keeps the lesson usable', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Denied', 'SecurityError')
      },
    }),
  )
  await page.goto('./')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('.answer')).toHaveCount(1)
  await capture(page, 'storage')
})

test('keyboard, accessible colors, reduced motion and narrow layouts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await accessible(page)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'History' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.answer')).toHaveCount(1)
  await expect(page.locator('.answer')).toHaveCSS('animation-name', 'none')
  await page.getByRole('button', { name: 'Settings' }).click()
  const shade = await page
    .getByRole('dialog')
    .evaluate((el) => getComputedStyle(el, '::backdrop').animationName)
  expect(shade).toBe('none')
  await page.getByLabel('Dark mode').check()
  await accessible(page)
  await page.keyboard.press('Escape')
  await accessible(page)
  for (const width of [320, 375, 768, 1024, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    for (const value of ['nl', 'en-US', 'ja'] as const) {
      await pick(page, 'header', languages[value])
      await fit(page, width, 800)
    }
  }
})

test('above goal, exact goal and a malformed save never overwrite prior data', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, 'broken'), keys.progress)
  await page.goto('./')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.clock.install()
  await page.keyboard.press('b')
  for (let i = 0; i < 4; i++) {
    await page.clock.fastForward(1100)
    await page.keyboard.press('g')
  }
  await expect(page.locator('#accuracy')).toHaveText('80%')
  await page.locator('.finish').click()
  await expect(page.getByText(messages['en-US'].met)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await page.clock.fastForward(1100)
  await page.keyboard.press('g')
  await expect(page.locator('#accuracy')).toHaveText('83.3%')
  expect(await page.evaluate((key) => localStorage.getItem(key), keys.progress)).toBe('broken')
})

test('scroll lock keeps marking and unlocking in reach on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  await page.locator('.board').getByRole('button', { name: 'Lock scrolling' }).click()
  const unlock = page.locator('.board').getByRole('button', { name: 'Lock scrolling' })
  await expect(unlock).toBeInViewport()
  await expect(page.locator('.score-key.correct')).toBeInViewport()
  await page.locator('.score-key.correct').click()
  await unlock.click()
  await expect(page.locator('html')).not.toHaveClass(/locked/)
  await expect(page.locator('.answer')).toHaveCount(1)
})

test('both sound cues work without network access after loading the tracker', async ({
  page,
  context,
}) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Current lesson' })).toBeVisible()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('checkbox', { name: 'Sound effects' }).check()
  await page.keyboard.press('Escape')
  const remoteMedia: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'media' && request.url().startsWith('http'))
      remoteMedia.push(request.url())
  })
  // Edge requests the tab icon after the load event. Disconnect once the page is idle.
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await page.keyboard.press('g')
  await page.keyboard.press('b')
  await expect(page.locator('.answer')).toHaveCount(2)
  await page.locator('.finish').click()
  await expect(page.getByRole('dialog')).toContainText('50%')
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(remoteMedia).toEqual([])
})

test('custom dropdowns keep keyboard navigation separate from scoring', async ({ page }) => {
  await page.goto('./')
  const trigger = page.locator('header').getByRole('combobox')
  const list = page.getByRole('listbox')
  const selected = page.getByRole('option', { selected: true })
  await expect(page.locator('select')).toHaveCount(0, { timeout: 1000 })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(selected).toHaveText('Use browser language')
  await page.keyboard.press('End')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(list).toHaveCount(0)
  await page.keyboard.press('Space')
  await page.keyboard.press('n')
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl')
  await expect(trigger).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(selected).toHaveText('Nederlands')
  await page.keyboard.press('Home')
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await trigger.click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await expect(list).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(list).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused()
  const filter = page.locator('.log').getByRole('combobox')
  await filter.click()
  for (const key of ['1', '2', 'ArrowLeft', 'ArrowRight', 'g', 'b', 'Backspace'])
    await page.keyboard.press(key)
  await page.keyboard.press('Escape')
  await expect(page.locator('.counter')).toHaveText('0')
  await expect(filter).toBeFocused()
  await expect(page).toHaveURL(/\/pimsleur-tracker\/$/)
})

test('menus stay in view, close on outside tap and respect reduced motion', async ({ page }) => {
  await page.goto('./')
  const language = page.locator('header').getByRole('combobox')
  const filter = page.locator('.log').getByRole('combobox')
  const menu = page.getByRole('listbox')
  await language.click()
  await expect(menu).toBeVisible()
  await expect(menu).toHaveCSS('opacity', '1')
  await expect(menu).not.toHaveCSS('transition-duration', '0s')
  await capture(page, 'language')
  await accessible(page)
  await page.locator('h1').click()
  await expect(menu).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const trigger of [language, filter]) {
      await trigger.click()
      await expect(menu).toHaveCSS('transition-duration', '0s')
      const rect = await menu.boundingBox()
      expect(rect).toBeTruthy()
      if (rect) {
        expect(rect.x).toBeGreaterThanOrEqual(0)
        expect(rect.x + rect.width).toBeLessThanOrEqual(width)
        expect(rect.y).toBeGreaterThanOrEqual(0)
        expect(rect.y + rect.height).toBeLessThanOrEqual(height)
      }
      await page.keyboard.press('Escape')
    }
  }
  await filter.click()
  await capture(page, 'filter')
  await language.click()
  await expect(menu).toHaveCount(1)
  await expect(menu).toHaveAccessibleName('Language')
  await page.keyboard.press('Escape')
})

test.describe('phone menus', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 720 } })
  test('touch selection and dismissal leave the lesson intact', async ({ page }) => {
    await page.goto('./')
    const trigger = page.locator('header').getByRole('combobox')
    await trigger.tap()
    await page.getByRole('option', { name: 'Nederlands' }).tap({ timeout: 4000 })
    await expect(page.locator('h1')).toHaveText(messages.nl.current)
    await trigger.tap()
    await page.locator('.brand').tap({ timeout: 3000 })
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(page.locator('.counter')).toHaveText('0')
  })
})

test.describe('phone interaction', () => {
  test.use({ viewport: { width: 402, height: 760 }, hasTouch: true })
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((key) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify({
            answers: Array.from({ length: 29 }, (_, i) => ({
              mark: i % 4 === 3 ? 'correct' : 'missed',
              seconds: Math.floor(i * 1.14),
            })),
            started: Date.now(),
            accumulated: 44000,
          }),
        )
    }, keys.progress)
    await page.goto('./')
    await expect(page.locator('.counter')).toHaveText('29')
  })

  test('no touch ring on dialog controls, keyboard focus stays visible', async ({ page }) => {
    await page.getByRole('button', { name: 'History' }).tap()
    const close = page.getByRole('button', { name: 'Close', exact: true })
    await expect(close).toBeFocused()
    await expect(close).toHaveCSS('outline-style', 'none', { timeout: 1000 })
    await page.keyboard.press('Tab')
    await expect(close).toHaveCSS('outline-style', 'solid')
    await close.tap()
    await expect(page.getByRole('dialog')).not.toBeVisible()
    await expect(page.locator('header button').first()).toHaveCSS('outline-style', 'none')
  })

  test('single stationary lock, breathing room and six keys per row', async ({ page }) => {
    const heading = await page.locator('h1').boundingBox()
    const pause = await page.locator('.pause').boundingBox()
    expect(pause!.y - heading!.y - heading!.height).toBeGreaterThanOrEqual(7)
    const lock = page.getByRole('button', { name: 'Lock scrolling' })
    await expect(lock).toHaveCount(1)
    await expect(lock).toBeInViewport()
    const before = await lock.boundingBox()
    await lock.tap()
    await expect(lock).toHaveCount(1)
    expect(await lock.boundingBox()).toEqual(before)
    await lock.tap()
    await page.getByRole('button', { name: 'Keyboard shortcuts' }).first().tap()
    await expect(page.locator('.key-group')).toHaveCount(2)
    for (const width of [402, 375, 320]) {
      await page.setViewportSize({ width, height: 700 })
      for (const group of await page.locator('.key-group').all()) {
        const boxes = await group.locator('button').evaluateAll((items) =>
          items.map((e) => {
            const el = e as HTMLElement
            return [el.offsetTop, el.offsetWidth, el.offsetHeight]
          }),
        )
        expect(boxes).toHaveLength(6)
        expect(new Set(boxes.map(([y]) => y)).size).toBe(1)
        for (const [, w, h] of boxes) {
          expect(w).toBeGreaterThanOrEqual(36)
          expect(h).toBeGreaterThanOrEqual(44)
        }
      }
      await fit(page, width, 700)
    }
  })
  test('a second tap dismisses either picker even when focus moves first', async ({ page }) => {
    for (const trigger of await page.getByRole('combobox').all()) {
      await trigger.tap()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await trigger.tap()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false', { timeout: 750 })
      await trigger.press('Enter')
      await trigger.evaluate((el) => el.blur())
      await trigger.tap()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false', { timeout: 750 })
    }
  })
  test('long miss lists stay compact and expand in summary and history', async ({ page }) => {
    await page.locator('.finish').tap()
    const review = page.getByRole('button', { name: /Missed answers.*22/ })
    await expect(review).toHaveAttribute('aria-expanded', 'false', { timeout: 1200 })
    await review.tap()
    await expect(page.locator('.miss-times li')).toHaveCount(22)
    await expect(page.locator('.miss-times li').first()).toHaveText('00:00')
    await expect(page.getByRole('button', { name: 'Save and finish' })).toBeInViewport()
    const times = page.locator('.miss-times')
    await expect.poll(() => times.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0)
    await capture(page, 'misses')
    await page.getByRole('button', { name: 'Save and finish' }).tap()
    await page.getByRole('button', { name: 'History' }).tap()
    await page.locator('summary').tap()
    await expect(review).toHaveAttribute('aria-expanded', 'false')
    await review.tap()
    await expect(page.locator('.miss-times li')).toHaveCount(22)
  })
  test('dragging the log pages in both directions without changing answers', async ({ page }) => {
    const first = page.locator('.answer .index').first()
    await expect(first).toHaveText('29')
    const rows = page.locator('.log ol').first()
    await rows.scrollIntoViewIfNeeded()
    const drag = async (dir: number) => {
      const bounds = await page.locator('.log').boundingBox()
      const center = bounds!.x + bounds!.width / 2
      const y = bounds!.y + 125
      await page.mouse.move(center + dir * 95, y)
      await page.mouse.down()
      await page.mouse.move(center - dir * 95, y, { steps: 10 })
      const gap = await page.locator('.answer-page').evaluateAll((slides) => {
        const current = slides.findIndex((el) => el.getAttribute('aria-hidden') === 'false')
        const adjacent = slides[current + 1] ?? slides[current - 1]
        const a = slides[current]!.getBoundingClientRect()
        const b = adjacent!.getBoundingClientRect()
        return Math.abs(a.left - b.left) - a.width
      })
      expect(gap).toBeGreaterThanOrEqual(16)
      await page.mouse.up()
    }
    await drag(1)
    await expect(first).toHaveText('21', { timeout: 1500 })
    await drag(-1)
    await expect(first).toHaveText('29')
    await page.getByRole('button', { name: 'Older' }).click()
    await expect(first).toHaveText('21')
    await pick(page, '.log', 'Missed')
    await expect(first).toHaveText('29')
    await drag(1)
    await expect(first).toHaveText('18')
    await expect(page.locator('.counter')).toHaveText('29')
  })
})

test('volume keeps the percent sign with its value and the track on a separate row', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('checkbox', { name: 'Sound effects' }).check()
  const slider = page.getByRole('slider')
  const field = page.getByRole('spinbutton')
  await expect(slider).toBeVisible()
  await expect(field).toHaveValue('5')
  await expect
    .poll(
      async () => {
        const a = await slider.boundingBox()
        const b = await field.boundingBox()
        return a!.y >= b!.y + b!.height && a!.width >= 200
      },
      { timeout: 1000 },
    )
    .toBe(true)
  await expect(field.locator('..')).toHaveText('%')
  await field.fill('37')
  await expect(slider).toHaveValue('37')
  await slider.press('ArrowRight')
  await expect(field).toHaveValue('38')
  await slider.press('End')
  await expect(field).toHaveValue('100')
  await expect(slider).toHaveAttribute('aria-valuetext', '100%')
  // Focus must stay inside the animated row, which clips overflow.
  expect(
    await slider.evaluate((el) => parseFloat(getComputedStyle(el).outlineOffset)),
  ).toBeLessThan(0)
  await slider.press('Shift+Tab')
  await expect(field).toBeFocused()
  await page.keyboard.type('42')
  await expect(slider).toHaveValue('42')
  await fit(page, 320, 680)
  await capture(page, 'volume')
  await slider.press('Home')
  await expect(field).toHaveValue('0')
  await field.fill('150')
  await field.press('Tab')
  await expect(field).toHaveValue('100')
  await page.reload()
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(slider).toHaveValue('100')
})

test.describe('sound output', () => {
  test.use({ hasTouch: true, viewport: { width: 402, height: 760 } })
  for (const cue of ['correct', 'missed']) {
    test('the slider scales the rendered ' + cue + ' cue', async ({ page }) => {
      await page.goto('./')
      const settings = page.getByRole('button', { name: 'Settings' })
      const control = page.getByRole('slider')
      const score = page.locator('.score-key.' + cue)
      const open = async () => {
        await settings.tap()
        await page.getByRole('checkbox', { name: 'Sound effects' }).check()
      }
      const close = async () => {
        await page.getByRole('button', { name: 'Close', exact: true }).tap()
        await expect(page.getByRole('dialog')).not.toBeVisible()
      }
      async function measure(level: number) {
        await expect(control).toHaveValue(String(level))
        await close()
        await page.evaluate(() => {
          window.cueOutput.peak = 0
        })
        await score.tap()
        await expect
          .poll(() => page.evaluate(() => window.cueOutput.peak), { timeout: 3500 })
          .toBeGreaterThan(0)
        await expect.poll(() => page.evaluate(() => window.cueOutput.state)).toBe('suspended')
        return page.evaluate(() => window.cueOutput.peak)
      }
      await open()
      const low = await measure(5)
      await open()
      // Tap the middle of the range without passing through mute.
      await control.tap()
      const half = await measure(50)
      expect(await page.evaluate(() => window.cueOutput.connections)).toBe(1)
      // The first cue after reload must also use the saved setting.
      await page.reload()
      await open()
      const restored = await measure(50)
      await open()
      await control.press('End')
      const full = await measure(100)
      expect(low / full).toBeCloseTo(0.05, 2)
      expect(half / full).toBeCloseTo(0.5, 2)
      expect(restored / full).toBeCloseTo(0.5, 2)
      await open()
      await page.getByRole('spinbutton').fill('5')
      const reduced = await measure(5)
      expect(reduced / full).toBeCloseTo(0.05, 2)
      await open()
      await control.press('Home')
      await close()
      await page.reload()
      await score.tap()
      await expect(page.locator('.counter')).toHaveText('6')
      expect(await page.evaluate(() => window.cueOutput.connections)).toBe(0)
      await expect(page.getByRole('alert')).toHaveCount(0)
    })
  }
})

test('a failed audio start preserves scoring and lets the user retry', async ({ page }) => {
  await page.addInitScript(() => {
    const resume = AudioContext.prototype.resume
    AudioContext.prototype.resume = function () {
      AudioContext.prototype.resume = resume
      return Promise.reject(new DOMException('Audio unavailable', 'NotAllowedError'))
    }
  })
  await page.goto('./')
  const sound = page.locator('.board-tool.sound')
  if ((await sound.getAttribute('aria-pressed')) !== 'true') await sound.click()
  await page.locator('.score-key.missed').click()
  await expect(page.getByRole('alert')).toHaveText(messages['en-US'].audioError)
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.counter')).toHaveText('1')
  await sound.click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.locator('.score-key.correct').click()
  await expect.poll(() => page.evaluate(() => window.cueOutput.peak)).toBeGreaterThan(0)
  await expect(page.locator('.counter')).toHaveText('2')
})
