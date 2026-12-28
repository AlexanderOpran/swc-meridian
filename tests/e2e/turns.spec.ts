import { expect, type Locator, type Page } from '@playwright/test'
import { button, chooseStatus, compact, filterBy, openFilter, select, tally, test } from './fixture'

// The small turns of a session: closing what is open, letting go of a check, narrowing the list
// and going on. None of them may cost a second press or take a tool away.

const deck = 'meridian-deck'

async function open(page: Page, path = '/native-items.html') {
  await page.goto(path)
  await expect(page.locator(deck)).toBeVisible()
}

async function corner(key: Locator, box: Locator) {
  const [own, whole] = await Promise.all([key.boundingBox(), box.boundingBox()])
  if (!own || !whole) throw new Error('Not on the screen')
  return {
    top: own.y - whole.y,
    end: whole.x + whole.width - own.x - own.width,
  }
}

for (const viewport of [{ width: 1366, height: 768 }, compact])
  test(`whatever opens closes at its upper right corner at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await open(page)
    await button(page, 'Inspect Deepwell').click()
    const reading = page.getByRole('dialog', { name: 'Item details' })
    const back = button(page, 'Back to items')
    await expect(back).toBeInViewport({ ratio: 1 })
    const own = await corner(back, reading)
    expect(own.top).toBeLessThan(24)
    expect(own.end).toBeLessThan(24)
    await back.click()
    await expect(reading).toHaveCount(0)
    await expect(button(page, 'Inspect Deepwell')).toBeFocused()

    await select(page, 'Northline 4').check()
    await select(page, 'Deepwell').check()
    await button(page, 'Compare 2 items').click()
    const sheet = page.locator('meridian-tray').getByRole('dialog', { name: /^Comparing/ })
    const close = sheet.getByRole('button', { name: 'Back to items' })
    await expect(close).toBeVisible()
    const other = await corner(close, sheet)
    expect(other.top).toBeLessThan(24)
    expect(other.end).toBeLessThan(32)
    await close.click()
    await expect(sheet).toHaveCount(0)
    await expect(tally(page, '2 selected')).toBeVisible()
  })

test('a filter narrows the list with its own button, and the layout keeps it', async ({ page }) => {
  await open(page)
  const shown = page.locator(deck).getByRole('status').first()
  await expect(shown).toHaveText('15 shown')
  await filterBy(page, 'Needs attention')
  await expect(shown).toHaveText('4 shown')
  await page.locator(deck).getByRole('button', { name: 'List', exact: true }).click()
  await expect(button(page, 'List')).toHaveAttribute('aria-pressed', 'true')
  await expect(shown).toHaveText('4 shown')
})

test('a press on a key is one press on the game’s own control', async ({ page }) => {
  await open(page)
  const presses = await page
    .locator('.inventory_options img[title="Filtering"]')
    .first()
    .evaluateHandle((original) => {
      const seen = { count: 0 }
      original.addEventListener('click', () => {
        seen.count += 1
      })
      return seen
    })
  const count = () => presses.evaluate((seen) => seen.count)
  const panel = await openFilter(page)
  expect(await count()).toBe(1)
  // The list goes on working under the panel, and none of it reaches the key of the game.
  await chooseStatus(panel, 'Needs attention')
  await select(page, 'Northline 4').check()
  await expect(panel).toBeVisible()
  expect(await count()).toBe(1)
  // The same key closes the panel, with one press and not with two.
  await page.locator('meridian-tools').getByRole('button', { name: 'Filter' }).click()
  await expect(panel).toBeHidden()
  expect(await count()).toBe(2)
  await expect(page.locator(deck).getByRole('status').first()).toHaveText('15 shown')
})

test('the game’s own menu checks and clears every item at once', async ({ page }) => {
  await open(page)
  const menu = page.locator('meridian-tools').getByRole('button', { name: 'Select' })
  await menu.click()
  await button(page, 'All Items').click()
  await expect(menu).toBeFocused()
  await expect(tally(page, '15 selected')).toBeVisible()
  await expect(page.locator('#listing :checked')).toHaveCount(15)
  // The arrow keys walk through the list, and Escape puts it away.
  await page.keyboard.press('ArrowDown')
  await expect(button(page, 'None')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, 'None')).toBeHidden()
  await expect(menu).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.locator('#listing :checked')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Checked gear' })).toHaveCount(0)
})

test('a check on a row that the page hides can be let go from the dock', async ({ page }) => {
  await open(page)
  await select(page, 'Hearthlight').check()
  await select(page, 'Deepwell').check()
  const row = page.locator('tr.inventory_entity_row[data-name="Hearthlight"]')
  await row.evaluate((element) => element.toggleAttribute('hidden', true))
  const dock = page.getByRole('region', { name: 'Checked gear' })
  await expect(dock.getByText('1 out of view')).toBeVisible()
  await dock.getByRole('button', { name: 'Deselect Hearthlight' }).click()
  await expect(dock.getByText('1 out of view')).toHaveCount(0)
  await expect(tally(page, '1 selected')).toBeVisible()
  await expect(select(page, 'Deepwell')).toBeChecked()
  await expect(row.locator('input.id-selector')).not.toBeChecked()
})

test('an empty list on a phone keeps the game’s own tools', async ({ page }) => {
  await page.setViewportSize(compact)
  await open(page, '/native-items.html?case=empty')
  await expect(page.getByText(/^Gear that you own/)).toBeVisible()
  const tools = page.locator('meridian-tools')
  await expect(tools.getByRole('link', { name: 'Carried' })).toBeVisible()
  await expect(tools.getByRole('button', { name: 'Sort' })).toBeVisible()
  await expect(await openFilter(page)).toBeInViewport({ ratio: 1 })
})

test('the search on a phone has the row to itself while it holds words', async ({ page }) => {
  await page.setViewportSize(compact)
  await open(page)
  const field = page.locator(deck).getByRole('searchbox', { name: 'Find an item' })
  // The count and the way out stand in the same field.
  const row = field.locator('..')
  const rest = await row.boundingBox()
  const first = await page.locator('tr.inventory_entity_row').first().boundingBox()
  await field.fill('reb')
  const busy = await row.boundingBox()
  expect(busy?.width ?? 0).toBeGreaterThan((rest?.width ?? 0) + 30)
  expect(await page.locator('tr.inventory_entity_row').first().boundingBox()).toEqual(first)
  await field.press('Escape')
  await expect(field).toHaveValue('')
  await expect.poll(() => row.boundingBox()).toEqual(rest)
})

test('the dock stays folded at the end of the page and comes out for the keyboard', async ({
  page,
}) => {
  await page.setViewportSize(compact)
  await open(page)
  await select(page, 'Northline 4').check()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const pane = page.locator('[data-meridian-below]')
  await expect(pane).toHaveCount(1)
  await expect(pane).not.toHaveAttribute('data-meridian-unfolded', '')
  await expect(pane).not.toHaveAttribute('data-meridian-below', '0')
  const action = page.locator('#eActionType')
  await action.focus()
  await expect(pane).toHaveAttribute('data-meridian-unfolded', '')
  await expect(action).toBeInViewport({ ratio: 1 })
})

test('a place that is already in view lights up when it is chosen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page)
  await button(page, 'Jump to location, 4 locations').click()
  await page
    .getByRole('dialog', { name: 'Jump to location' })
    .getByRole('button', { name: /^Aster Vale/ })
    .click()
  const lit = page.locator('h2[data-meridian-bay]').first()
  await expect.poll(() => lit.evaluate((node) => node.getAnimations().length)).toBeGreaterThan(0)
  // The light goes out again, and nothing keeps moving.
  await expect
    .poll(() => lit.evaluate((node) => node.getAnimations().length), { timeout: 4000 })
    .toBe(0)
})

test('a reading in a very low window keeps its name and its warning whole', async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 384 })
  await open(page)
  await button(page, 'Inspect Beacon reserve').click()
  const reading = page.getByRole('dialog', { name: 'Item details' })
  const name = reading.getByRole('heading', { name: 'Beacon reserve' })
  await expect(name).toBeInViewport({ ratio: 1 })
  const [title, warning] = await Promise.all([
    name.boundingBox(),
    reading.locator('.item-alert').boundingBox(),
  ])
  if (!title || !warning) throw new Error('A part of the reading is missing')
  expect(warning.y).toBeGreaterThanOrEqual(title.y + title.height)
})

test('a comparison ends where a column of the plan ends', async ({ page }) => {
  await open(page)
  await select(page, 'Northline 4').check()
  await select(page, 'Deepwell').check()
  await button(page, 'Compare 2 items').click()
  const sheet = page.getByRole('dialog', { name: 'Comparing 2 items' })
  await expect(sheet).toBeVisible()
  const ends = await page
    .locator('h2[data-meridian-bay]')
    .evaluateAll((heads) => heads.map((head) => Math.round(head.getBoundingClientRect().right)))
  await expect
    .poll(async () => {
      const box = await sheet.boundingBox()
      return box ? ends.includes(Math.round(box.x + box.width)) : false
    })
    .toBe(true)
})
