import { expect, test, type Page } from '@playwright/test'
import { button, compact, select } from './fixture'

// The local preview injects Meridian itself. Do not mount a second extension over it.
test.beforeEach(({ baseURL }) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw new Error('Loopback only')
})

const preview = '/items.html?theme=eclipse'

async function openBays(page: Page) {
  await page.goto(preview)
  await expect(button(page, 'By location')).toHaveAttribute('aria-pressed', 'true')
  return page.locator('#listing')
}

test('location and list layouts change Tab order without moving native controls or changing the submission', async ({
  page,
}) => {
  const listing = await openBays(page)
  const controls = await listing.locator('.id-selector').elementHandles()
  expect(controls).toHaveLength(15)
  const check = select(page, 'Deepwell')
  await check.check()
  await select(page, 'Hearthlight').check()
  const group = page.getByRole('textbox', { name: 'Group name' })
  await group.fill('Unsubmitted assignment')
  const form = page.locator('form#inventory-form')
  const payload = () => form.evaluate((node: HTMLFormElement) => [...new FormData(node)])
  const original = await payload()
  expect(original).toEqual([
    ['items', '70101'],
    ['items', '70102'],
    ['group', 'Unsubmitted assignment'],
  ])
  const firstEnd = button(page, 'Rename Northline 4')
  const nextInPlace = page.getByRole('link', { name: 'View Hearthlight', exact: true })
  await firstEnd.press('Tab')
  await expect(nextInPlace).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(firstEnd).toBeFocused()
  await button(page, 'List').click()
  await expect(listing.getByRole('heading')).toHaveCount(0)
  await firstEnd.press('Tab')
  await expect(check).toBeFocused()
  await button(page, 'By location').click()
  await firstEnd.press('Tab')
  await expect(nextInPlace).toBeFocused()
  expect(
    await listing
      .locator('.id-selector')
      .evaluateAll(
        (current, before) =>
          current.length === before.length && current.every((node, i) => node === before[i]),
        controls,
      ),
  ).toBe(true)
  expect(await payload()).toEqual(original)
  await expect(button(page, 'Compare 2 selected here')).toBeVisible()
})

test('jump starts keyboard navigation at the chosen location on a compact screen', async ({
  page,
}) => {
  await page.setViewportSize(compact)
  const listing = await openBays(page)
  const trigger = button(page, 'Jump to location, 4 locations')
  const index = page.getByRole('dialog', { name: 'Jump to location' })
  const start = index.getByRole('button', { name: /^Aster Vale/ })
  await trigger.press('Enter')
  await expect(start).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(index).toBeHidden()
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(start).toBeFocused()
  await page.keyboard.press('End')
  await expect(index.getByRole('button', { name: /^Silver Thread/ })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  const target = index.getByRole('button', { name: /^Farwater/ })
  await expect(target).toBeFocused()
  await expect(target).toContainText('2 with warnings')
  await page.keyboard.press('Enter')
  const place = listing.getByRole('heading', { name: 'Farwater 3 items 2 with warnings' })
  await expect(place).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Inspect Beacon reserve')).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Tab')
  const first = listing.getByRole('row').filter({ has: select(page, 'Beacon reserve') })
  await expect(first.getByRole('link', { name: 'Power cell' })).toBeFocused()
  await button(page, 'Rename Beacon reserve').press('Tab')
  await expect(page.getByRole('link', { name: 'View Emberhand' })).toBeFocused()
})

test('warning review follows the visible locations even with an unrelated search and checked items', async ({
  page,
}) => {
  await openBays(page)
  const check = select(page, 'Beacon reserve')
  await check.check()
  const finder = page.getByRole('searchbox', { name: 'Find an item' })
  await finder.fill('Ready')
  const review = button(page, '4 with warnings')
  await review.press('Enter')
  const detail = page.getByRole('dialog', { name: 'Item details' })
  const identity = detail.getByRole('heading')
  await expect(detail.getByText('Items with warnings')).toBeVisible()
  await expect(identity).toHaveText('Deepwell')
  await expect(detail.getByText('Replace filter')).toBeVisible()
  await expect(button(page, 'Previous item')).toBeDisabled()
  const next = button(page, 'Next item')
  await next.press('Enter')
  await expect(identity).toHaveText('Beacon reserve')
  await expect(detail.getByText('Selected on this page')).toBeVisible()
  await next.press('Enter')
  await expect(identity).toHaveText('Coastal survey')
  await expect(detail.getByText('Not selected for actions')).toBeVisible()
  await next.press('Enter')
  await expect(identity).toHaveText(/^Samples from the western basin/)
  await expect(detail.getByText('Seal damaged')).toBeVisible()
  await expect(next).toBeDisabled()
  await button(page, 'Previous item').press('Enter')
  await expect(identity).toHaveText('Coastal survey')
  await page.keyboard.press('Escape')
  await expect(review).toBeFocused()
  await expect(check).toBeChecked()
  await expect(finder).toHaveValue('Ready')
  await expect(page.locator('#listing :checked')).toHaveCount(1)
})

test('a native warning update refreshes the count and returns focus when review ends', async ({
  page,
}) => {
  const listing = await openBays(page)
  await button(page, '4 with warnings').click()
  await expect(button(page, 'Back to items')).toBeFocused()
  await listing.getByText('Replace filter', { exact: true }).evaluate((status) => {
    status.classList.remove('warning')
    status.textContent = 'Ready'
  })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(button(page, '3 with warnings')).toBeFocused()
  await expect(
    listing.getByRole('heading', { name: 'Ember Quay 4 items', exact: true }),
  ).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('Beacon reserve')
})

test('moving an item updates its location, warnings and Tab order while preserving an active draft', async ({
  page,
}) => {
  const listing = await openBays(page)
  const check = select(page, 'Deepwell')
  await check.check()
  await button(page, 'Rename Deepwell').click()
  const editor = page.getByRole('textbox', { name: 'Item name' })
  await editor.fill('Draft designation')
  const row = listing.getByRole('row').filter({ has: check })
  await row.getByRole('link', { name: 'Ember Quay' }).evaluate((place) => {
    place.textContent = 'Aster Vale'
  })
  await expect(
    listing.getByRole('heading', { name: 'Aster Vale 6 items 1 with warnings' }),
  ).toBeVisible()
  await expect(
    listing.getByRole('heading', { name: 'Ember Quay 3 items', exact: true }),
  ).toBeVisible()
  await expect(editor).toBeFocused()
  await expect(editor).toHaveValue('Draft designation')
  await button(page, 'Rename Northline 4').press('Tab')
  await expect(row.getByRole('link', { name: 'View Deepwell' })).toBeFocused()
  await expect(check).toBeChecked()
})

test('a focused draft and its selection follow the same item across shelves and columns', async ({
  page,
}) => {
  const listing = await openBays(page)
  await select(page, 'Hearthlight').check()
  await button(page, 'Rename Deepwell').click()
  const editor = page.getByRole('textbox', { name: 'Item name' })
  await editor.fill('Deepwell repair cycle')
  const original = await editor.elementHandle()
  await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(9, 15))

  const hidden = listing.locator('tr[data-name="Hearthlight"]')
  await hidden.evaluate((row) => row.setAttribute('hidden', ''))
  await expect(page.getByText('1 checked in hidden rows')).toBeVisible()
  async function expectDraftAt(viewport: typeof compact) {
    await page.setViewportSize(viewport)
    await expect(editor).toBeInViewport({ ratio: 1 })
    await expect(editor).toBeFocused()
    await expect(editor).toHaveValue('Deepwell repair cycle')
    expect(
      await editor.evaluate(
        (input: HTMLInputElement, before) => [
          input === before,
          input.selectionStart,
          input.selectionEnd,
        ],
        original,
      ),
    ).toEqual([true, 9, 15])
  }
  await expectDraftAt(compact)
  await expectDraftAt({ width: 1920, height: 1080 })
  await expectDraftAt({ width: 1366, height: 768 })
  await expect(hidden.locator('input')).toBeChecked()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Save')).toBeFocused()
})

test('reflow respects a player who scrolled a focused draft out of view', async ({ page }) => {
  await page.setViewportSize(compact)
  const listing = await openBays(page)
  await button(page, 'Rename Deepwell').click()
  const editor = page.getByRole('textbox', { name: 'Item name' })
  await editor.fill('Keep this draft')
  await expect(editor).toBeInViewport()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(editor).not.toBeInViewport()

  await page.setViewportSize({ width: 430, height: 760 })
  await listing
    .locator('tr[data-name="Hearthlight"]')
    .evaluate((row) => row.setAttribute('hidden', ''))
  await expect(listing.getByRole('heading', { name: 'Aster Vale 4 items' })).toBeVisible()
  await expect(editor).toBeFocused()
  await expect(editor).toHaveValue('Keep this draft')
  await expect(editor).not.toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('native hidden checks stay in the form without reserving a blank place in the grid', async ({
  page,
}) => {
  const listing = await openBays(page)
  const check = select(page, 'Deepwell')
  await check.check()
  const row = listing.locator('tr[data-name="Deepwell"]')
  const secondTile = listing.locator('tr[data-name="Hearthlight"]')
  const position = () =>
    secondTile.evaluate((node) => {
      const box = node.getBoundingClientRect()
      return [box.x + window.scrollX, box.y + window.scrollY]
    })
  const before = await position()
  await row.evaluate((node) => node.setAttribute('hidden', ''))
  await expect(page.getByText('1 checked in hidden rows')).toBeVisible()
  await expect(button(page, '3 with warnings')).toBeVisible()
  expect(await position()).toEqual(before)
  await expect(row.locator('input')).toBeChecked()
  await row.evaluate((node) => node.removeAttribute('hidden'))
  await expect(check).toBeChecked()
  await expect(button(page, '4 with warnings')).toBeVisible()
  await expect(page.getByText('1 checked in hidden rows')).toHaveCount(0)
})

test('a new native caption suspends grouping without replacing an active editor or checked row', async ({
  page,
}) => {
  const listing = await openBays(page)
  const check = select(page, 'Hearthlight')
  await check.check()
  await button(page, 'Rename Deepwell').click()
  const editor = page.getByRole('textbox', { name: 'Item name' })
  await editor.fill('Draft designation')
  await listing.evaluate((table) => {
    const caption = document.createElement('caption')
    caption.textContent = 'Native inventory summary'
    table.append(caption)
  })
  await expect(listing.locator('caption')).toHaveText(['Native inventory summary'])
  await expect(listing.locator('[data-meridian-bay], [data-meridian-owned]')).toHaveCount(0)
  await expect(button(page, 'By location')).toHaveCount(0)
  await expect(editor).toBeFocused()
  await expect(check).toBeChecked()
  await listing.locator('caption').evaluate((caption) => caption.remove())
  await expect(button(page, 'By location')).toBeVisible()
  await expect(editor).toBeFocused()
  await expect(editor).toHaveValue('Draft designation')
  await expect(check).toBeChecked()
})

test('compact List starts with the first item and never clips a new native header control', async ({
  page,
}) => {
  await page.setViewportSize(compact)
  const listing = await openBays(page)
  await button(page, 'List').click()
  const top = await listing.evaluate((table) => table.getBoundingClientRect().top)
  const first = listing.locator('tr.inventory_entity_row').first()
  expect(await first.evaluate((row) => row.getBoundingClientRect().top)).toBeCloseTo(top, 0)
  await button(page, 'By location').click()
  await listing.getByRole('columnheader', { name: 'Select' }).evaluate((cell) => {
    const control = document.createElement('input')
    control.type = 'checkbox'
    control.setAttribute('aria-label', 'Select all inventory')
    cell.append(control)
  })
  await expect(button(page, 'By location')).toHaveCount(0)
  const check = listing.getByRole('checkbox', { name: 'Select all inventory' })
  await check.check()
  await expect(check).toBeChecked()
  await check.evaluate((control) => control.remove())
  await expect(button(page, 'By location')).toBeVisible()
})

test('browsers without grid reading order retain List and native keyboard order', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS)
    CSS.supports = (property: string, value?: string) =>
      !property.startsWith('reading-flow') &&
      (value === undefined ? supports(property) : supports(property, value))
  })
  await page.goto(preview)
  await expect(button(page, 'Inspect Deepwell')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Item layout' })).toHaveCount(0)
  await expect(page.locator('#listing caption')).toHaveCount(0)
  await button(page, 'Rename Northline 4').press('Tab')
  await expect(select(page, 'Deepwell')).toBeFocused()
})
