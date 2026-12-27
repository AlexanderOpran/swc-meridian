import { expect, type Page } from '@playwright/test'
import { button, capture, select, test } from './fixture'

async function open(page: Page) {
  await page.goto('/native-items.html')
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
    image: page.getByRole('link', { name: 'View Deepwell' }),
    tooltip: host.getByRole('tooltip'),
    detail: host.getByRole('dialog', { name: 'Item details' }),
  }
}

test('a preview stays under the pointer without taking space, focus or selection', async ({
  page,
}) => {
  const { host, image, trigger, tooltip, detail } = await open(page)
  const form = page.getByRole('form', { name: 'Item inventory' })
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
  await image.hover()
  await expect(tooltip).toBeInViewport({ ratio: 1 })
  await expect(tooltip.getByRole('heading')).toHaveText('Deepwell')
  await expect(tooltip.getByText('Replace filter')).toBeVisible()
  await expect(tooltip.getByRole('button')).toHaveCount(0)
  await expect(tooltip.getByText('Not selected for actions')).toBeVisible()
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
  await image.click()
  await expect(page.getByRole('heading', { name: 'Deepwell' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Return to items' })).toBeVisible()
})

for (const [layout, width, item, side, block] of [
  ['By location', 1366, 'Deepwell', 'right', 'center'],
  ['By location', 900, 'Blue forge', 'left', 'center'],
  ['By location', 625, 'Deepwell', 'bottom', 'center'],
  ['By location', 625, 'Deepwell', 'top', 'end'],
  ['List', 1366, 'Deepwell', 'right', 'center'],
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

for (const [width, side] of [
  [670, 'bottom'],
  [1440, 'left'],
  [1920, 'right'],
] as const) {
  test(`pinning near an edge keeps the reading on the same side at ${width}px`, async ({
    page,
    extension,
  }) => {
    const popup = await extension.open('popup')
    await popup.getByRole('radio', { name: 'Eclipse' }).check()
    await page.bringToFront()
    await page.setViewportSize({ width, height: 900 })
    await page.mouse.move(0, 0)
    const { tooltip, detail } = await open(page)
    await select(page, 'Northline 4').check()
    await select(page, 'Deepwell').check()
    const beacon = button(page, 'Inspect Beacon reserve')
    await beacon.hover()
    await expect(tooltip).toBeInViewport({ ratio: 1 })
    await expect(tooltip).toHaveAttribute('data-placement', side)
    const left = await tooltip.evaluate((node) => node.getBoundingClientRect().left)
    await beacon.click()
    await expect(detail).toBeInViewport({ ratio: 1 })
    await detail.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
    expect(await detail.getAttribute('data-placement')).toBe(side)
    expect(await detail.evaluate((node) => node.getBoundingClientRect().left)).toBe(left)
    if (side === 'bottom') {
      const row = page.getByRole('row').filter({ has: beacon })
      const bottom = await row.evaluate((node) => node.getBoundingClientRect().bottom)
      expect(await detail.evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThan(
        bottom,
      )
    }
    await expect(detail.getByText('Not selected for actions')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(beacon).toBeFocused()
  })
}

test('a native location link remains directly clickable across the route into the preview', async ({
  page,
}) => {
  const { trigger, tooltip } = await open(page)
  const location = page
    .getByRole('row')
    .filter({ has: trigger })
    .getByRole('link', { name: 'Ember Quay' })
  await trigger.hover()
  await expect(tooltip).toHaveAttribute('data-placement', 'right')
  await location.click()
  await expect(page.getByRole('heading', { name: 'Ember Quay' })).toBeVisible()
  await expect(tooltip).toHaveCount(0)
})

test('keyboard preview opens in place and Escape restores the opener without reopening', async ({
  page,
}) => {
  const { image, trigger, tooltip, detail, host } = await open(page)
  await image.focus()
  await page.keyboard.press('Tab')
  await expect(trigger).toBeFocused()
  await expect(tooltip).toContainText('Replace filter')
  const form = page.getByRole('form', { name: 'Item inventory' })
  const before = await form.boundingBox()
  await page.keyboard.press('Enter')
  await expect(detail).toBeInViewport({ ratio: 1 })
  await expect(tooltip).toHaveCount(0)
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(button(page, 'Back to items')).toBeFocused()
  expect(await form.boundingBox()).toEqual(before)
  await button(page, 'Next item').press('Enter')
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
  const group = page.getByRole('textbox', { name: 'Group name' })
  await group.fill('Unsubmitted cargo')
  await select(page, 'Northline 4').check()
  await trigger.hover()
  await expect(tooltip).toBeVisible()
  await trigger.click()
  await expect(tooltip).toHaveCount(0)
  await expect(detail).toBeVisible()
  await expect(detail.getByText('Replace filter')).toBeVisible()
  await page.mouse.move(0, 0)
  await button(page, 'Next item').click()
  await expect(detail.getByRole('heading')).toHaveText('Winter light')
  await button(page, 'Rename Deepwell').click()
  await expect(detail).toHaveCount(0)
  const editor = page.getByRole('textbox', { name: 'Item name' })
  await expect(editor).toBeFocused()
  await editor.fill('Deepwell draft')
  await expect(group).toHaveValue('Unsubmitted cargo')
  await expect(select(page, 'Northline 4')).toBeChecked()
  await expect(select(page, 'Deepwell')).not.toBeChecked()
  await expect(page.getByRole('status', { name: 'Inventory feedback' })).toBeEmpty()
  await editor.press('Escape')
  await expect(button(page, 'Rename Deepwell')).toBeFocused()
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
