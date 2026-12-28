import { expect, type Page } from '@playwright/test'
import { button, compact, filterBy, select, tally, test } from './fixture'

// Small things that break trust when they fail: a page that jumps, a check that seems lost,
// a key that stops working. Each of these happened once.

const reading = 'Item details'

/** The checks are the game's own, so they are there before Meridian is. */
async function open(page: Page) {
  await page.goto('/native-items.html')
  await expect(button(page, 'Inspect Deepwell')).toBeVisible()
}

test('a new theme repaints the page without moving it', async ({ page, extension }) => {
  await open(page)
  const inspect = button(page, 'Inspect Field notes')
  await inspect.scrollIntoViewIfNeeded()
  await page.evaluate(() => scrollBy({ top: 120, behavior: 'instant' }))
  const top = () => inspect.evaluate((node) => Math.round(node.getBoundingClientRect().top))
  const before = await top()
  const settings = await extension.theme('Eclipse', page)
  await expect(page.locator('html')).toHaveAttribute('data-meridian-theme', 'eclipse')
  await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThan(2)
  await settings.close()
})

test('nothing that the game hides comes back', async ({ page }) => {
  await open(page)
  const shown = await page.evaluate(() => {
    const parts = document.querySelectorAll<HTMLElement>(
      '.inventory_header, .inventory_options > *, tr.inventory_entity_row, tr.inventory_entity_row > td, .inventory_action_pane, .action_pane',
    )
    const failures: string[] = []
    for (const way of ['class', 'attribute'])
      for (const part of parts) {
        if (way === 'class') part.classList.add('hidden')
        else part.hidden = true
        if (part.checkVisibility()) failures.push(`${way}: ${part.tagName} ${part.className}`)
        part.classList.remove('hidden')
        part.hidden = false
      }
    return { failures, count: parts.length }
  })
  expect(shown.count).toBeGreaterThan(50)
  expect(shown.failures).toEqual([])
})

test('Escape closes one thing at a time', async ({ page }) => {
  await open(page)
  await button(page, 'Inspect Deepwell').click()
  const details = page.getByRole('dialog', { name: reading })
  await expect(details).toBeVisible()
  await page.evaluate(() => {
    const note = document.createElement('p')
    note.id = 'game-note'
    note.popover = 'auto'
    note.textContent = 'A note of the game'
    document.body.append(note)
    note.showPopover()
  })
  await expect(page.locator('#game-note')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#game-note')).toBeHidden()
  await expect(details).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(details).toHaveCount(0)
  await expect(button(page, 'Inspect Deepwell')).toBeFocused()
})

test('a form reset takes the dock with it', async ({ page }) => {
  await open(page)
  await select(page, 'Deepwell').check()
  await expect(tally(page, '1 selected')).toBeVisible()
  await select(page, 'Deepwell').evaluate((check: HTMLInputElement) => check.form?.reset())
  await expect(page.getByRole('region', { name: 'Checked gear' })).toHaveCount(0)
})

test('a page that returns with its old checks raises the dock again', async ({ page }) => {
  await open(page)
  // The browser restores these after the page is ready. No event reaches the form.
  await select(page, 'Deepwell').evaluate((check: HTMLInputElement) => {
    check.checked = true
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  })
  await expect(page.getByRole('button', { name: /^Find Deepwell/ })).toBeVisible()
})

test('the directory opens from a check and from the search field', async ({ page }) => {
  await open(page)
  const check = select(page, 'Deepwell')
  const field = page.getByRole('searchbox', { name: 'Find a destination or item' })
  await check.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('Alt+k')
  await expect(field).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(check).toBeFocused()
  const find = page.getByRole('searchbox', { name: 'Find an item' })
  await find.fill('ember')
  await page.keyboard.press('Alt+k')
  await field.fill('ember')
  // The item with that name comes before a menu that only contains the letters.
  const list = page
    .getByRole('dialog', { name: 'Navigate' })
    .getByRole('button', { name: /Inspect/ })
  await expect(list.first()).toHaveAccessibleName(/^Emberhand/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: reading }).getByRole('heading')).toHaveText(
    'Emberhand',
  )
})

test('arrow keys lead from check to check', async ({ page }) => {
  await open(page)
  await select(page, 'Northline 4').focus()
  await page.keyboard.press('ArrowRight')
  await expect(select(page, 'Deepwell')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(select(page, 'Deepwell')).toBeChecked()
  await page.keyboard.press('ArrowDown')
  await expect(select(page, 'Winter light')).toBeFocused()
  await expect(select(page, 'Winter light')).not.toBeChecked()
})

for (const viewport of [{ width: 1366, height: 768 }, compact])
  test(`a filter cannot make a check disappear at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await open(page)
    await select(page, 'Northline 4').check()
    await select(page, 'Deepwell').check()
    await filterBy(page, 'Ready')
    const dock = page.getByRole('region', { name: 'Checked gear' })
    await expect(dock).toContainText('2')
    await expect(dock).toContainText('1 out of view')
    await expect(dock.getByText('Deepwell', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Find Northline 4/ })).toBeVisible()
  })

test('a warning names the same type of gear elsewhere and leads there', async ({ page }) => {
  await open(page)
  await button(page, 'Inspect Beacon reserve').click()
  const details = page.getByRole('dialog', { name: reading })
  await details.getByRole('button', { name: /Dawn relay/ }).click()
  await expect(details.getByRole('heading')).toHaveText('Dawn relay')
  await expect(details.getByText('Same type, no warning')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(details).toHaveCount(0)
})

test('a short window still finds the way back', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 540 })
  await open(page)
  const check = select(page, 'Field notes')
  await check.scrollIntoViewIfNeeded()
  await check.check()
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(150)
  // The control for a jump is not in view here, so the player scrolls up to it first.
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await button(page, 'Jump to location, 4 locations').click()
  await page.getByRole('button', { name: /^Silver Thread/ }).click()
  await button(page, 'Return to Field notes').click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before)
  await expect(check).toBeFocused()
})
