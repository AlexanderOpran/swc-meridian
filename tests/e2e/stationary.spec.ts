import { expect, type Locator, type Page } from '@playwright/test'
import { button, compact, infotext, select, tally, test } from './fixture'

const themes = ['Nightwatch', 'Daywatch', 'Eclipse'] as const
// A transition lasts 160 ms, so each state is sampled a little longer.
const settle = 190

test.use({ viewport: { width: 1366, height: 900 } })

/** Records the position of a control and everything in it on every frame until `stop`. */
async function record(control: Locator) {
  const recording = await control.evaluateHandle((element) => {
    const parts = [element, ...element.querySelectorAll('*')]
    const layers = [null, '::before', '::after']
    const round = (value: number) => Math.round(value * 100) / 100
    const place = () =>
      parts
        .map((part) => {
          const { left, top, width, height } = part.getBoundingClientRect()
          return [left, top, width, height].map(round).join(' ')
        })
        // A pseudo-element can't be measured, so compare the styles that could move it.
        .concat(
          layers.map((layer) => {
            const style = getComputedStyle(element, layer)
            return [style.transform, style.translate, style.scale, style.fontWeight].join(' ')
          }),
        )
        .join('\n')
    const look = () =>
      layers
        .map((layer) => {
          const style = getComputedStyle(element, layer)
          return [
            style.color,
            style.backgroundColor,
            style.backgroundImage,
            style.borderColor,
            style.boxShadow,
            style.opacity,
            style.outlineStyle === 'none' ? '' : style.outline,
            style.textDecoration,
            style.filter,
          ].join(' ')
        })
        .join('\n')
    const rest = place()
    const moves = new Set<string>()
    let frames = 0
    let active = true
    function sample() {
      if (!active) return
      frames++
      const now = place()
      if (now !== rest) moves.add(now)
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
    return {
      look,
      stop() {
        active = false
        return { frames, rest, moves: [...moves] }
      },
    }
  })
  return {
    look: () => recording.evaluate((entry) => entry.look()),
    stop: () => recording.evaluate((entry) => entry.stop()),
  }
}

interface Options {
  /**
   * Releases on the control. Otherwise the pointer leaves it first, so nothing opens or submits.
   */
  click?: boolean
  /** For the current page and the active layout, which don't change their look on hover. */
  settled?: boolean
}

/** Hover, press, release and keyboard focus can change colors, but never position or size. */
async function expectStill(page: Page, control: Locator, { click, settled }: Options = {}) {
  await expect(control).toBeInViewport({ ratio: 1 })
  await page.mouse.move(1, 1)
  await page.waitForTimeout(settle)
  const box = await control.boundingBox()
  if (!box) throw new Error('Missing control')
  const scroll = await page.evaluate(() => window.scrollY)
  const recording = await record(control)
  const rest = await recording.look()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(settle)
  const hovered = await recording.look()
  await page.mouse.down()
  // Look at once, because a press must not wait for a transition.
  const pressed = await recording.look()
  await page.waitForTimeout(settle)
  if (!click) await page.mouse.move(1, 1)
  await page.mouse.up()
  await page.waitForTimeout(settle)
  await page.keyboard.press('Shift')
  await control.focus()
  await page.waitForTimeout(settle)
  const ring = await control.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    let hit = document.elementFromPoint(left + width / 2, top + height / 2)
    while (hit?.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(left + width / 2, top + height / 2)
      if (!inner || inner === hit) break
      hit = inner
    }
    const field = element.closest('.text-field')
    const style = getComputedStyle(field ?? element)
    return {
      visible: element.matches(':focus-visible'),
      clear: !!hit && (element.contains(hit) || !!element.closest('label')?.contains(hit)),
      width: style.outlineStyle === 'none' ? 0 : parseFloat(style.outlineWidth),
      color: style.outlineColor,
    }
  })
  const { frames, rest: start, moves } = await recording.stop()
  const name = await control.evaluate(
    (element) => element.getAttribute('aria-label') ?? element.textContent?.trim(),
  )
  expect(frames, name + ' was sampled throughout').toBeGreaterThan(20)
  expect(moves, `${name} stays at\n${start}`).toEqual([])
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll)
  expect(ring, name + ' shows keyboard focus').toMatchObject({ visible: true, clear: true })
  expect(ring.width, name + ' has a focus ring').toBeGreaterThanOrEqual(2)
  expect(ring.color).not.toMatch(/, 0\)|transparent/)
  if (!settled) expect(hovered, name + ' responds to the pointer').not.toBe(rest)
  expect(pressed, name + ' responds to a press').not.toBe(hovered)
  await page.mouse.move(1, 1)
}

for (const theme of themes) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page, extension }) => {
      if (theme !== 'Nightwatch') {
        const popup = await extension.theme(theme, page)
        await popup.close()
      }
      // This test needs the real transitions. The others run with reduced motion.
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.goto('/native-items.html')
      await expect(page.locator('meridian-deck')).toHaveAttribute(
        'data-meridian-theme',
        theme.toLowerCase(),
      )
      await expect(button(page, 'Inspect Northline 4')).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
      })
    })

    test('shell controls stay still through every state', async ({ page }) => {
      const rail = page.getByRole('navigation', { name: 'Quick access' })
      await expectStill(page, rail.getByRole('link', { name: 'Room Travel' }))
      await expectStill(page, rail.getByRole('link', { name: 'Items' }), { settled: true })
      await expectStill(page, button(page, 'Game menu'))
      await expectStill(page, button(page, 'Personal Notes'))
      await expectStill(page, button(page, 'Personal inventory'))
      await expectStill(page, button(page, 'Navigate'))
      const lamps = page.getByRole('navigation', { name: 'News and messages' })
      await expectStill(page, lamps.getByRole('link', { name: 'Messages' }))
      await button(page, 'Navigate').click()
      const directory = page.getByRole('navigation', { name: 'Game destinations' })
      await expect(directory).toBeVisible()
      await page.waitForTimeout(600)
      await expectStill(page, directory.getByRole('link', { name: 'Ships', exact: true }))
      await expectStill(page, button(page, 'Close'))
    })

    test('inventory controls stay still through every state', async ({ page }) => {
      const row = page.getByRole('row').filter({ has: select(page, 'Hearthlight') })
      await expectStill(page, button(page, '4 with warnings'))
      await expectStill(page, button(page, 'Jump to location, 4 locations'))
      await expectStill(page, button(page, 'By location'), { settled: true })
      await expectStill(page, button(page, 'List'))
      const tools = page.locator('meridian-tools')
      await expectStill(page, tools.getByRole('link', { name: 'Assigned' }))
      await expectStill(page, tools.getByRole('button', { name: 'Filter' }))
      await expectStill(page, tools.getByRole('button', { name: 'Select' }))
      await expectStill(page, tools.getByRole('button', { name: 'More tools' }))
      await expectStill(page, select(page, 'Hearthlight'))
      await expectStill(page, button(page, 'Edit Hearthlight'))
      await expectStill(page, row.getByRole('link', { name: 'Set Destination' }))
      await expectStill(page, button(page, 'Inspect Hearthlight'))
      await select(page, 'Northline 4').check()
      await select(page, 'Deepwell').check()
      await page.waitForTimeout(900)
      await expectStill(page, page.getByRole('button', { name: 'Find Deepwell' }))
      await expectStill(page, button(page, 'Compare 2 items'))
      const note = await infotext(page)
      await note.fill('Survey reserve')
      await expectStill(page, button(page, 'Process'))
    })

    test('controls in readings, comparisons and the place index stay still', async ({ page }) => {
      await select(page, 'Northline 4').check()
      await select(page, 'Deepwell').check()
      await button(page, '4 with warnings').click()
      await page.waitForTimeout(700)
      await expectStill(page, button(page, 'Next warning'), { click: true })
      await expectStill(page, button(page, 'Back to items'))
      await expectStill(page, button(page, 'Open Personal Notes'))
      await page.keyboard.press('Escape')
      await button(page, 'Compare 2 items').click()
      await page.waitForTimeout(500)
      await expectStill(page, button(page, 'Back to items'))
      await expectStill(page, button(page, 'Compare 2 items'))
      await page.keyboard.press('Escape')
      await button(page, 'Jump to location, 4 locations').click()
      const index = page.getByRole('dialog', { name: 'Jump to location' })
      await page.waitForTimeout(400)
      await expectStill(page, index.getByRole('button', { name: /^Farwater/ }))
      await expectStill(page, button(page, 'Close locations'))
    })
  })
}

for (const theme of themes) {
  for (const width of [1366, 1024, compact.width]) {
    test(`a check moves nothing else in ${theme} at ${width}px`, async ({ page, extension }) => {
      if (theme !== 'Nightwatch') {
        const popup = await extension.theme(theme, page)
        await popup.close()
      }
      await page.setViewportSize({ width, height: width === compact.width ? 844 : 768 })
      await page.goto('/native-items.html')
      await expect(button(page, 'Inspect Northline 4')).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      // Every control that was there before the check. The dock is new, so the rows after it can
      // start lower at the end of the page.
      const positions = () =>
        page.evaluate(async () => {
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
          const pane = document.querySelector('.inventory_action_pane')
          const surfaces = [
            document,
            ...['meridian-stations', 'meridian-bridge', 'meridian-deck'].flatMap(
              (tag) => document.querySelector(tag)?.shadowRoot ?? [],
            ),
          ]
          return surfaces.flatMap((surface) =>
            Array.from(surface.querySelectorAll('button, a[href], input, h2'))
              .filter(
                (element) =>
                  element.checkVisibility() &&
                  !pane?.contains(element) &&
                  !(
                    pane && pane.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING
                  ),
              )
              .map((element) => {
                const { x, y, width, height } = element.getBoundingClientRect()
                const name = element.getAttribute('aria-label') ?? element.textContent?.trim()
                return [name, x + scrollX, y + scrollY, width, height].join(' ')
              }),
          )
        })
      const before = await positions()
      expect(before.length).toBeGreaterThan(80)
      await select(page, 'Northline 4').check()
      await expect(tally(page, '1 selected')).toBeVisible()
      expect(await positions()).toEqual(before)
      await select(page, 'Blue forge').check()
      await expect(button(page, 'Compare 2 items')).toBeEnabled()
      expect(await positions()).toEqual(before)
      await select(page, 'Northline 4').uncheck()
      await select(page, 'Blue forge').uncheck()
      await expect(page.locator('meridian-tray')).toBeHidden()
      expect(await positions()).toEqual(before)
    })
  }
}
