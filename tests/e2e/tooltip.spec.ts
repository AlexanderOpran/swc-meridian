import { expect, type Page } from '@playwright/test'
import { button, capture, infotext, picture, receipt, rename, row, select, test } from './fixture'

async function open(page: Page) {
  await page.goto('/native-items.html')
  // A first movement needs a place to come from. Without one it looks like a resting pointer.
  await page.mouse.move(1, 1)
  const host = page.locator('meridian-item-detail')
  const trigger = button(page, 'Inspect Deepwell')
  await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
  await expect(host.locator('[popover]')).toHaveCount(0)
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  return {
    host,
    trigger,
    image: picture(page, 'Deepwell'),
    tooltip: host.getByRole('tooltip'),
    detail: host.getByRole('dialog', { name: 'Item details' }),
  }
}

test('a preview stays under the pointer without taking space, focus or selection', async ({
  page,
}) => {
  const { host, image, trigger, tooltip, detail } = await open(page)
  const form = page.locator('#inventory-form')
  const dimensions = () =>
    form.evaluate((node) => {
      const column = node.closest('[role="main"]')
      if (!column) throw new Error('Missing inventory column')
      return [node.getBoundingClientRect().width, column.getBoundingClientRect().width]
    })
  expect(await host.evaluate((node) => node.getClientRects().length)).toBe(0)
  const widths = await dimensions()
  expect(widths[0]).toBe(widths[1])
  const checked = select(page, 'Northline 4')
  await checked.check()
  await checked.focus()
  // The game's picture brings its own title. A second card never opens on top of that one.
  await expect(image).toHaveAttribute('title', /Deepwell/)
  await image.hover()
  await page.waitForTimeout(400)
  await expect(tooltip).toHaveCount(0)
  await trigger.hover()
  await expect(tooltip).toBeInViewport({ ratio: 1 })
  await expect(tooltip.getByRole('heading')).toHaveText('Deepwell')
  await expect(tooltip.getByText('Replace filter')).toBeVisible()
  await expect(tooltip.getByRole('button')).toHaveCount(0)
  await expect(tooltip.getByText('Not selected. 1 other is selected')).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(detail).toHaveCount(0)
  await tooltip.hover()
  // The pointer is over the reading for longer than the 200ms crossing allowance.
  await page.waitForTimeout(300)
  await expect(tooltip).toBeVisible()
  await expect(checked).toBeFocused()
  expect(await dimensions()).toEqual(widths)
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await expect(checked).toBeChecked()
  await expect(select(page, 'Deepwell')).not.toBeChecked()
  await expect(checked).toBeFocused()
  // The picture stays the game's own link. One press on it is the game's to answer.
  const presses = await image.evaluateHandle((link) => {
    const seen = { count: 0 }
    link.addEventListener('click', (event) => {
      event.preventDefault()
      seen.count += 1
    })
    return seen
  })
  await image.click()
  expect(await presses.evaluate(({ count }) => count)).toBe(1)
  await expect(detail).toHaveCount(0)
})

for (const [layout, width, item, side, block] of [
  ['By location', 1366, 'Deepwell', 'right', 'center'],
  ['By location', 900, 'Dawn relay', 'left', 'center'],
  ['By location', 625, 'Deepwell', 'bottom', 'center'],
  ['By location', 625, 'Coastal survey', 'top', 'end'],
  ['List', 1366, 'Deepwell', 'bottom', 'start'],
  ['List', 1366, 'Coastal survey', 'top', 'end'],
] as const) {
  test(`${layout} keeps a ${side} preview reachable at normal and slow speeds`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 768 })
    const { tooltip } = await open(page)
    if (layout === 'List') await button(page, 'List').click()
    await expect(button(page, layout)).toHaveAttribute('aria-pressed', 'true')
    const trigger = button(page, 'Inspect ' + item)
    await trigger.evaluate((node, block) => {
      node.closest('tr')?.scrollIntoView({ block, behavior: 'instant' })
    }, block)
    await trigger.hover()
    await expect(tooltip).toHaveAttribute('data-placement', side)
    await tooltip.hover()
    await expect(tooltip).toContainText(item)
    await page.mouse.move(0, 0)
    await expect(tooltip).toHaveCount(0)

    await trigger.hover()
    await expect(tooltip).toHaveAttribute('data-placement', side)
    const original = await tooltip.elementHandle()
    const from = await trigger.boundingBox()
    const to = await tooltip.boundingBox()
    if (!from || !to) throw new Error('Missing inspection trigger or preview')
    // Cross edge to edge, spending longer than the ordinary hide delay in the gap.
    const dx = side === 'right' ? 1 : side === 'left' ? -1 : 0
    const dy = side === 'bottom' ? 1 : side === 'top' ? -1 : 0
    const startX = from.x + from.width / 2 + dx * (from.width / 2 - 2)
    const startY = from.y + from.height / 2 + dy * (from.height / 2 - 2)
    const endX = to.x + to.width / 2 - dx * (to.width / 2 - 6)
    const endY = to.y + to.height / 2 - dy * (to.height / 2 - 6)
    async function approach(fraction: number) {
      await page.mouse.move(
        startX + (endX - startX) * fraction,
        startY + (endY - startY) * fraction,
      )
      await page.waitForTimeout(90)
    }
    await page.mouse.move(startX, startY)
    await approach(0.2)
    await approach(0.4)
    await approach(0.6)
    await approach(0.8)
    await page.mouse.move(endX, endY)
    await expect(tooltip).toContainText(item)
    expect(
      await tooltip.evaluate((node, old) => node === old && node.matches(':hover'), original),
    ).toBe(true)
    await page.mouse.move(0, 0)
    await expect(tooltip).toHaveCount(0)
    await expect(select(page, item)).not.toBeChecked()
  })
}

for (const [width, item, side] of [
  [625, 'Beacon reserve', 'bottom'],
  [1440, 'Beacon reserve', 'right'],
  [1440, 'Gannet', 'left'],
  [1920, 'Gannet', 'left'],
] as const) {
  test(`pinning ${item} near an edge keeps the reading on the ${side} at ${width}px`, async ({
    page,
    extension,
  }) => {
    await extension.theme('Eclipse', page)
    await page.setViewportSize({ width, height: 900 })
    await page.mouse.move(0, 0)
    const { tooltip, detail } = await open(page)
    await select(page, 'Northline 4').check()
    await select(page, 'Deepwell').check()
    const beacon = button(page, 'Inspect ' + item)
    await beacon.hover()
    await expect(tooltip).toBeInViewport({ ratio: 1 })
    await expect(tooltip).toHaveAttribute('data-placement', side)
    const facts = () =>
      page.locator('meridian-item-detail :is(h2, .item-state, dl)').evaluateAll((nodes) =>
        nodes.map((node) => {
          const { x, y, width, height } = node.getBoundingClientRect()
          return [x, y, width, height]
        }),
      )
    const before = await facts()
    // Gear that is all right has no state to read.
    expect(before).toHaveLength(item === 'Gannet' ? 2 : 3)
    await beacon.click()
    await expect(detail).toBeInViewport({ ratio: 1 })
    await detail.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
    expect(await detail.getAttribute('data-placement')).toBe(side)
    // Pinning changes the last row only. Whatever was being read stays where it was.
    expect(await facts()).toEqual(before)
    if (side === 'bottom') {
      // The card stays in view above its reading.
      const card = page.getByRole('row').filter({ has: beacon })
      await expect(card).toBeInViewport({ ratio: 1 })
      const end = await card.evaluate((node) => node.getBoundingClientRect().bottom)
      expect(await detail.evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThan(end)
    }
    await expect(detail.getByText('Not selected. 2 others are selected')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(beacon).toBeFocused()
  })
}

test('a native link remains directly clickable across the route into the preview', async ({
  page,
}) => {
  const { trigger, tooltip } = await open(page)
  const course = row(page, 'Deepwell').getByRole('link', { name: 'Set Destination' })
  await trigger.hover()
  await expect(tooltip).toHaveAttribute('data-placement', 'right')
  await Promise.all([page.waitForURL(/\/travel\/directed\.php\?/), course.click()])
})

test('keyboard preview opens in place and Escape restores the opener without reopening', async ({
  page,
}) => {
  const { image, trigger, tooltip, detail, host } = await open(page)
  await image.focus()
  await page.keyboard.press('Tab')
  await expect(trigger).toBeFocused()
  await expect(tooltip).toContainText('Replace filter')
  const form = page.locator('#inventory-form')
  const before = await form.boundingBox()
  await page.keyboard.press('Enter')
  await expect(detail).toBeInViewport({ ratio: 1 })
  await expect(tooltip).toHaveCount(0)
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(button(page, 'Back to items')).toBeFocused()
  expect(await form.boundingBox()).toEqual(before)
  await page.keyboard.press('ArrowRight')
  // Next follows the current shelf, even when the game interleaves locations.
  await expect(detail.getByRole('heading')).toHaveText('Winter light')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  // A programmatic return must not start another delayed preview.
  await page.waitForTimeout(300)
  await expect(host.locator('[popover]')).toHaveCount(0)
  expect(await form.boundingBox()).toEqual(before)
})

test('pointer activation pins the preview and an outside press reaches the original form', async ({
  page,
}) => {
  const { trigger, tooltip, detail } = await open(page)
  const note = await infotext(page)
  await note.fill('Unsubmitted cargo')
  await select(page, 'Northline 4').check()
  await trigger.hover()
  await expect(tooltip).toBeVisible()
  await trigger.click()
  await expect(tooltip).toHaveCount(0)
  await expect(detail).toBeVisible()
  await expect(detail.getByText('Replace filter')).toBeVisible()
  await page.mouse.move(0, 0)
  await page.keyboard.press('ArrowRight')
  await expect(detail.getByRole('heading')).toHaveText('Winter light')
  await expect(button(page, 'Inspect Winter light')).toHaveAttribute('aria-expanded', 'true')
  const editor = await rename(page, 'Deepwell')
  await expect(detail).toHaveCount(0)
  await expect(editor).toBeFocused()
  await editor.fill('Deepwell draft')
  await expect(note).toHaveValue('Unsubmitted cargo')
  await expect(select(page, 'Northline 4')).toBeChecked()
  await expect(select(page, 'Deepwell')).not.toBeChecked()
  await expect(receipt(page)).toBeEmpty()
  await editor.press('Escape')
  await expect(
    row(page, 'Deepwell').getByRole('button', { name: 'Deepwell', exact: true }),
  ).toBeFocused()
})

test('the reading stays inside both viewport edges and switches to a sheet at real 200% zoom', async ({
  page,
  extension,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 })
  const { detail, host } = await open(page)
  // Give the last shelf room to pass the top edge, even in the densest layout.
  await page.addStyleTag({ content: 'body { padding-bottom: 110vh }' })
  const long = page.getByRole('button', { name: /^Inspect DockworkerColdWeather/ })
  await long.click()
  await expect(detail.getByRole('heading')).toHaveText(/^DockworkerColdWeather/)
  await expect(detail).toBeInViewport({ ratio: 1 })
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect
    .poll(() =>
      detail.evaluate((panel) => Math.round(innerHeight - panel.getBoundingClientRect().bottom)),
    )
    .toBe(12)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect
    .poll(() => detail.evaluate((panel) => Math.round(panel.getBoundingClientRect().top)))
    .toBe(12)
  await extension.zoom200(page)
  await expect
    .poll(() => page.evaluate(() => [innerWidth, matchMedia('(width <= 600px)').matches]))
    .toEqual([550, true])
  await expect(detail).toHaveAttribute('data-sheet', '')
  await expect(detail).toBeInViewport({ ratio: 1 })
  await expect(detail.getByRole('heading')).toHaveText(/^DockworkerColdWeather/)
  await expect(button(page, 'Back to items')).toBeFocused()
  expect(
    await detail.evaluate(
      (node) =>
        node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().bottom === innerHeight,
    ),
  ).toBe(true)
  // Chromium captures the wrong document offset after tab zoom on a deeply scrolled page.
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(detail).toBeInViewport({ ratio: 1 })
  await capture(page, 'item-sheet-zoom-200')
  await page.keyboard.press('Escape')
  await expect(long).toBeFocused()
  await expect(long).toBeInViewport({ ratio: 1 })
  await expect(host.locator('[popover]')).toHaveCount(0)
})
