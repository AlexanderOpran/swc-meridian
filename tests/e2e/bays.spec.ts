import { expect, test, type Locator, type Page } from '@playwright/test'
import { button, compact, infotext, picture, rename, row, select } from './fixture'

// The preview server injects Meridian itself, so don't load the extension as well.
test.beforeEach(({ baseURL }) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw new Error('Loopback only')
})

const preview = '/items.html?theme=eclipse'

async function openBays(page: Page) {
  await page.goto(preview)
  await expect(button(page, 'By location')).toHaveAttribute('aria-pressed', 'true')
  return page.locator('#listing')
}

/**
 * Heading of a place. Its name holds the place, the number of items, the shared location and the
 * number of warnings.
 */
function bay(listing: Locator, place: string, items: number, warnings = 0) {
  const alert = warnings ? `${warnings} with warnings` : ''
  return listing.getByRole('heading', {
    name: new RegExp(`^${place} ${items} items?\\D*${alert}$`),
  })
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
  const note = await infotext(page)
  await note.fill('Unsubmitted words')
  const form = page.locator('form#inventory-form')
  const payload = () => form.evaluate((node: HTMLFormElement) => [...new FormData(node)])
  const original = await payload()
  expect(original).toEqual([
    ['items', '70101'],
    ['items', '70102'],
    ['eActionType', '24'],
    ['autocomplete_ap1', ''],
    ['strNewName', ''],
    ['infotext', 'Unsubmitted words'],
  ])
  const firstEnd = button(page, 'Edit Northline 4')
  const nextInPlace = picture(page, 'Hearthlight')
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
  await expect(button(page, 'Compare 2 items')).toBeVisible()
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
  await expect(bay(listing, 'Farwater', 3, 2)).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Inspect Beacon reserve')).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(select(page, 'Beacon reserve')).toBeFocused()
  await button(page, 'Edit Beacon reserve').press('Tab')
  await expect(picture(page, 'Emberhand')).toBeFocused()
})

test('warning review follows the visible locations even with an unrelated search and checked items', async ({
  page,
}) => {
  await openBays(page)
  const check = select(page, 'Beacon reserve')
  await check.check()
  const finder = page.getByRole('searchbox', { name: 'Find an item' })
  await finder.fill('gauntlet')
  const review = button(page, '4 with warnings')
  await review.press('Enter')
  const detail = page.getByRole('dialog', { name: 'Item details' })
  const identity = detail.getByRole('heading')
  const steps = page.getByRole('group', { name: 'Items with warnings' })
  await expect(steps.getByText('1 of 4')).toBeVisible()
  await expect(identity).toHaveText('Deepwell')
  await expect(detail.getByText('Replace filter')).toBeVisible()
  await expect(button(page, 'Previous warning')).toBeDisabled()
  const next = button(page, 'Next warning')
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(identity).toHaveText('Beacon reserve')
  await expect(detail.getByText('Selected', { exact: true })).toBeVisible()
  await next.press('Enter')
  await expect(identity).toHaveText('Coastal survey')
  await expect(detail.getByText('Not selected. 1 other is selected')).toBeVisible()
  await next.press('Enter')
  await expect(identity).toHaveText(/^Samples from the western basin/)
  await expect(detail.getByText('Seal damaged')).toBeVisible()
  await expect(next).toBeDisabled()
  await page.keyboard.press('ArrowLeft')
  await expect(identity).toHaveText('Coastal survey')
  await expect(next).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Back to items')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(review).toBeFocused()
  await expect(check).toBeChecked()
  await expect(finder).toHaveValue('gauntlet')
  await expect(page.locator('#listing :checked')).toHaveCount(1)
})

test('a native warning update refreshes the count and returns focus when review ends', async ({
  page,
}) => {
  const listing = await openBays(page)
  await button(page, '4 with warnings').click()
  await expect(button(page, 'Next warning')).toBeFocused()
  await row(page, 'Deepwell')
    .locator('td > .warning')
    .evaluate((status) => {
      status.classList.remove('warning')
      status.textContent = 'Ready'
    })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(button(page, '3 with warnings')).toBeFocused()
  await expect(bay(listing, 'Ember Quay', 4)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('Beacon reserve')
})

test('moving an item updates its location, warnings and Tab order while preserving an active draft', async ({
  page,
}) => {
  const listing = await openBays(page)
  const check = select(page, 'Deepwell')
  await check.check()
  const editor = await rename(page, 'Deepwell')
  await editor.fill('Draft designation')
  await row(page, 'Deepwell')
    .locator('.inventory_location em')
    .evaluate((place) => {
      place.textContent = 'Aster Vale'
    })
  await expect(bay(listing, 'Aster Vale', 6, 1)).toBeVisible()
  await expect(bay(listing, 'Ember Quay', 3)).toBeVisible()
  await expect(editor).toBeFocused()
  await expect(editor).toHaveValue('Draft designation')
  await button(page, 'Edit Northline 4').press('Tab')
  await expect(picture(page, 'Deepwell')).toBeFocused()
  await expect(check).toBeChecked()
})

test('a focused draft and its selection follow the same item across shelves and columns', async ({
  page,
}) => {
  await openBays(page)
  await select(page, 'Hearthlight').check()
  const editor = await rename(page, 'Deepwell')
  await editor.fill('Deepwell repair cycle')
  const original = await editor.elementHandle()
  await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(9, 15))

  const hidden = row(page, 'Hearthlight')
  await hidden.evaluate((row) => row.setAttribute('hidden', ''))
  await expect(page.getByText('1 out of view')).toBeVisible()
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
  // Tab moves on to the next control of the same card.
  await page.keyboard.press('Tab')
  await expect(row(page, 'Deepwell').getByRole('button', { name: 'Engineering' })).toBeFocused()
})

test('reflow respects a player who scrolled a focused draft out of view', async ({ page }) => {
  await page.setViewportSize(compact)
  const listing = await openBays(page)
  const editor = await rename(page, 'Deepwell')
  await editor.fill('Keep this draft')
  await expect(editor).toBeInViewport()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(editor).not.toBeInViewport()

  await page.setViewportSize({ width: 430, height: 760 })
  await row(page, 'Hearthlight').evaluate((node) => node.setAttribute('hidden', ''))
  await expect(bay(listing, 'Aster Vale', 4)).toBeVisible()
  await expect(editor).toBeFocused()
  await expect(editor).toHaveValue('Keep this draft')
  await expect(editor).not.toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('native hidden checks stay in the form without reserving a blank place in the grid', async ({
  page,
}) => {
  await openBays(page)
  const check = select(page, 'Deepwell')
  await check.check()
  const gear = row(page, 'Deepwell')
  const secondTile = row(page, 'Hearthlight')
  const position = () =>
    secondTile.evaluate((node) => {
      const box = node.getBoundingClientRect()
      return [box.x + window.scrollX, box.y + window.scrollY]
    })
  const before = await position()
  await gear.evaluate((node) => node.setAttribute('hidden', ''))
  await expect(page.getByText('1 out of view')).toBeVisible()
  await expect(button(page, '3 with warnings')).toBeVisible()
  expect(await position()).toEqual(before)
  await expect(gear.locator('input')).toBeChecked()
  await gear.evaluate((node) => node.removeAttribute('hidden'))
  await expect(check).toBeChecked()
  await expect(button(page, '4 with warnings')).toBeVisible()
  await expect(page.getByText('1 out of view')).toHaveCount(0)
})

test('a new native caption suspends grouping without replacing an active editor or checked row', async ({
  page,
}) => {
  const listing = await openBays(page)
  const check = select(page, 'Hearthlight')
  await check.check()
  const editor = await rename(page, 'Deepwell')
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
  await button(page, 'Edit Northline 4').press('Tab')
  await expect(select(page, 'Deepwell')).toBeFocused()
})
