import { expect, type Page } from '@playwright/test'
import {
  audit,
  button,
  capture,
  chooseStatus,
  compact,
  filterBy,
  infotext,
  openFilter,
  receipt,
  select,
  tally,
  test,
} from './fixture'

/** Nothing of Meridian's is left in the inventory. The bar around the page may stay. */
async function expectOriginal(page: Page) {
  await expect(
    page.locator(
      '[data-meridian-items], [data-meridian-item], .inventory [data-meridian-owned], ' +
        'meridian-item-detail, meridian-tray, meridian-tools',
    ),
  ).toHaveCount(0)
  await expect(page.locator('meridian-deck').getByRole('searchbox')).toHaveCount(0)
  await expect(page.locator('#inventory-form .inventory_header').first()).toBeVisible()
}

async function open(page: Page) {
  await page.goto('/native-items.html')
  const deck = page.locator('meridian-deck')
  await expect(deck).toHaveCount(1)
  await expect(page.locator('.inventory_image button[data-meridian-owned]')).toHaveCount(15)
  return deck
}

test('warns again at native actions and separates matches from checked items', async ({ page }) => {
  await page.setViewportSize(compact)
  const deck = await open(page)
  await select(page, 'Northline 4').check()
  await select(page, 'Deepwell').check()
  await select(page, 'Hearthlight').check()
  const search = deck.getByRole('searchbox')
  await search.fill('Low charge')
  await expect(deck.getByRole('status').filter({ hasText: '2 found' })).toContainText(
    '0 of 3 selected match',
  )
  await search.fill('')
  // A phone keeps the game's tools behind one key. The list starts higher that way.
  const tools = button(page, 'Filter, sort and select')
  await expect(tools).toHaveAttribute('aria-expanded', 'false')
  const panel = await openFilter(page)
  await expect(tools).toHaveAttribute('aria-expanded', 'true')
  await chooseStatus(panel, 'Ready')
  await panel.getByRole('button', { name: 'Filter', exact: true }).click()
  await expect(panel).toBeHidden()
  // The gear, its warning and the native action travel together. Nothing has to be found again.
  const actions = page.locator('#actions')
  const scope = actions.locator('[data-meridian-item-scope]')
  await expect(scope).toBeInViewport({ ratio: 0.99 })
  // The game took that row off the page. The tray still knows its name and counts it.
  await expect(scope.getByText('3 selected', { exact: true })).toBeVisible()
  await expect(scope.getByText('1 out of view')).toBeVisible()
  await expect(scope.getByText('Deepwell', { exact: true })).toBeVisible()
  await expect(scope.getByRole('button', { name: /^Find / })).toHaveText([
    /Northline 4/,
    /Hearthlight/,
  ])
  await search.fill('Northline')
  await button(page, 'Actions').click()
  const note = await infotext(page)
  await expect(note).toBeInViewport({ ratio: 1 })
  await expect(scope).toBeInViewport({ ratio: 0.99 })
  await capture(page, 'hidden-selection-actions')
  await note.fill('All three')
  const compare = button(page, 'Compare 2 items')
  await compare.focus()
  const position = await page.evaluate(() => window.scrollY)
  await compare.press('Enter')
  const sheet = page.getByRole('dialog', { name: 'Comparing 2 items' })
  const items = sheet.getByRole('table', { name: 'Comparing 2 items' })
  await expect(items.getByRole('columnheader')).toHaveText([/Northline 4/, /Hearthlight/])
  await expect(items.getByText('Deepwell')).toHaveCount(0)
  await expect(items.getByRole('rowheader', { name: 'Location' })).toHaveCount(1)
  await expect(sheet.getByText('This filter hides 1 selected item.')).toBeVisible()
  await button(page, 'Back to items').press('Enter')
  await expect(compare).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(position)
  await expect(note).toHaveValue('All three')
  await expect(search).toHaveValue('Northline')
  await expect(scope).toBeInViewport()
  await button(page, 'Process').click()
  await expect(receipt(page)).toHaveText('Updated 3 selected')
  await filterBy(page, 'All items')
  await expect(scope.getByText('3 selected', { exact: true })).toBeVisible()
  await expect(scope.getByText('out of view')).toHaveCount(0)
  await expect(button(page, 'Review game notice')).toBeHidden()
  await expect(button(page, 'Compare 3 items')).toHaveCount(1)
})

for (const target of ['row', 'group']) {
  for (const how of ['hidden', 'class', 'display', 'visibility']) {
    test(`native ${target} hidden by ${how} stays out of search and comparison`, async ({
      page,
    }) => {
      await page.setViewportSize(compact)
      const deck = await open(page)
      const row = page.locator('tr.inventory_entity_row').nth(1)
      const element = target === 'row' ? row : row.locator('..')
      await select(page, 'Deepwell').check()
      await select(page, 'Northline 4').check()
      await element.evaluate((node, method) => {
        if (!(node instanceof HTMLElement)) throw new Error('Missing fixture control')
        if (method === 'class') node.classList.add('hidden')
        else if (method === 'display') node.style.display = 'none'
        else if (method === 'visibility') node.style.visibility = 'hidden'
        else node.hidden = true
      }, how)
      await expect(row).toBeHidden()
      await expect(deck.getByText('14 shown')).toBeVisible()
      const scope = page.locator('#actions [data-meridian-item-scope]')
      // Actions still reach the hidden row, so the total counts it.
      await expect(scope.getByText('2 selected', { exact: true })).toBeVisible()
      await expect(scope.getByText('1 out of view')).toBeVisible()
      await expect(deck.getByRole('status').filter({ hasText: 'out of view' })).toHaveText(
        /2 checked\.\s+1 of them out of view\./,
      )
      await expect(button(page, 'Compare 2 items')).toHaveCount(0)
      await expect(button(page, 'Only 1 in view')).toBeDisabled()
      const search = deck.getByRole('searchbox')
      await search.fill('Deepwell')
      await expect(deck.getByText('No matches on this page')).toBeVisible()
      await search.fill('')
      await element.evaluate((node) => {
        if (!(node instanceof HTMLElement)) throw new Error('Missing fixture control')
        node.classList.remove('hidden')
        node.style.removeProperty('display')
        node.style.removeProperty('visibility')
        node.hidden = false
      })
      await expect(row).toBeVisible()
      await expect(button(page, 'Compare 2 items')).toBeVisible()
      await expect(button(page, 'Inspect Deepwell')).toHaveCount(1)
      await expect(select(page, 'Deepwell')).toBeChecked()
    })
  }
}

test('does not disturb a focused search when the native menu count or destination changes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1050, height: 768 })
  const deck = await open(page)
  const search = deck.getByRole('searchbox')
  await search.fill('Northline')
  const menu = page.locator('#inventorypersonal .inventory-item').first()
  const links = menu.locator('.inventory-data-area a')
  const shortcut = page
    .getByRole('navigation', { name: 'Quick access' })
    .getByRole('link', { name: 'Ships', exact: true })
  await expect(shortcut).toBeVisible()
  await links.last().evaluate((node) => {
    node.textContent = '321'
  })
  await links.first().evaluate((node) => node.setAttribute('aria-disabled', 'true'))
  await expect(shortcut).toHaveCount(0)
  await links.first().evaluate((node) => node.removeAttribute('aria-disabled'))
  await expect(shortcut).toBeVisible()
  await menu.evaluate((node) => node.remove())
  await expect(shortcut).toHaveCount(0)
  await expect(search).toHaveValue('Northline')
  await expect(search).toBeFocused()
  await expect(button(page, '1 found. Open the next match')).toBeVisible()
})

test('withdraws on password and ownership changes and recovers exactly once', async ({ page }) => {
  const deck = await open(page)
  const actions = page.locator('tr.inventory_entity_row').first().locator('td').last()
  await actions.evaluate((node) => {
    const field = document.createElement('input')
    field.type = 'password'
    const form = document.createElement('div')
    form.append(field)
    node.append(form)
  })
  await expect(deck).toHaveCount(0)
  await expect(page.locator('meridian-item-detail,[data-meridian-owned]')).toHaveCount(0)
  await page.locator('input[type=password]').evaluate((node) => node.parentElement?.remove())
  await expect(deck).toHaveCount(1)
  const tab = page.locator('.inventory_middle > span > span').first()
  await tab.evaluate((node) => node.classList.remove('active'))
  await expectOriginal(page)
  await tab.evaluate((node) => node.classList.add('active'))
  await expect(deck.getByRole('searchbox')).toHaveCount(1)
  await expect(page.locator('.inventory_image button[data-meridian-owned]')).toHaveCount(15)
})

test('a checkbox reassigned to another form leaves the original selection intact', async ({
  page,
}) => {
  const deck = await open(page)
  const check = page.locator('#inventory-form input.id-selector').first()
  await check.check()
  await check.evaluate((node) => {
    const form = document.createElement('form')
    form.id = 'other-form'
    document.body.append(form)
    node.setAttribute('form', form.id)
  })
  await expectOriginal(page)
  await expect(check).toBeChecked()
  await expect(page.locator('[data-meridian-item-scope]')).toHaveCount(0)
  await check.evaluate((node) => node.removeAttribute('form'))
  await expect(deck.getByRole('searchbox')).toHaveCount(1)
  await expect(check).toBeChecked()
  await expect(tally(page, '1 selected')).toBeVisible()
})

test('item popup keeps warnings separate from selection and closes for comparison', async ({
  page,
}) => {
  const deck = await open(page)
  const panel = page.locator('meridian-item-detail').getByRole('dialog', { name: 'Item details' })
  const opener = button(page, 'Inspect Deepwell')
  await expect(panel).toHaveCount(0)
  const skip = button(page, 'Skip to items')
  await page.keyboard.press('Tab')
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(select(page, 'Northline 4')).toBeFocused()
  await select(page, 'Northline 4').check()
  await select(page, 'Hearthlight').check()
  const list = page.locator('[data-meridian-item-list]')
  const width = await list.evaluate((node) => node.getBoundingClientRect().width)
  await opener.press('Enter')
  await expect(panel.getByRole('heading', { name: 'Deepwell' })).toBeVisible()
  await expect(panel.getByText('Not selected. 2 others are selected')).toBeVisible()
  await expect(
    panel.getByRole('paragraph').filter({ hasText: 'Replace filter' }).locator('svg'),
  ).toHaveCount(1)
  await expect(button(page, 'Back to items')).toBeFocused()
  await expect(select(page, 'Deepwell')).not.toBeChecked()
  await expect(panel).toBeInViewport({ ratio: 1 })
  await expect(panel).toHaveAttribute('data-placement', 'right')
  const edge = await opener.evaluate((node) => node.getBoundingClientRect().right)
  expect(await panel.evaluate((node) => node.getBoundingClientRect().left)).toBeGreaterThan(edge)
  expect(await list.evaluate((node) => node.getBoundingClientRect().width)).toBe(width)
  const labels = list.locator('.inventory_image button[data-meridian-owned] span')
  await expect(labels).toHaveCount(15)
  expect(
    await labels.evaluateAll((nodes) =>
      nodes.every(
        (node) =>
          node.getBoundingClientRect().height <= parseFloat(getComputedStyle(node).lineHeight) + 1,
      ),
    ),
  ).toBe(true)
  await capture(page, 'wide-item-warning')
  await audit(page, 'meridian-deck', 'meridian-tray', 'meridian-item-detail')
  const compare = button(page, 'Compare 2 items')
  await compare.press('Enter')
  await expect(panel).toHaveCount(0)
  await expect(opener).toHaveAttribute('aria-expanded', 'false')
  const sheet = page.getByRole('dialog', { name: 'Comparing 2 items' })
  await expect(sheet).toBeInViewport({ ratio: 1 })
  await expect(sheet.getByRole('columnheader')).toHaveText([/Northline 4/, /Hearthlight/])
  await expect(sheet.getByText('Deepwell')).toHaveCount(0)
  // Comparing is not a separate page. The deck stays where it was.
  await expect(deck.getByRole('searchbox')).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(compare).toBeFocused()
  await expect(panel).toHaveCount(0)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await expect(select(page, 'Northline 4')).toBeChecked()
  await expect(select(page, 'Hearthlight')).toBeChecked()
  await expect(select(page, 'Deepwell')).not.toBeChecked()
})

test('moving an inspection between layouts preserves its object, control and return row', async ({
  page,
}) => {
  await open(page)
  const detail = page.locator('meridian-item-detail').getByRole('dialog', { name: 'Item details' })
  const opener = button(page, 'Inspect Coastal survey')
  const next = button(page, 'Next item')
  const back = button(page, 'Back to items')
  await opener.focus()
  await opener.press('Enter')
  await expect(back).toBeFocused()
  const original = await detail.elementHandle()
  await page.setViewportSize(compact)
  await expect(detail).toHaveAttribute('data-sheet', '')
  await expect(detail.getByRole('heading', { name: 'Coastal survey' })).toBeVisible()
  await expect(back).toBeFocused()
  await next.focus()
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(detail).toHaveAttribute('data-placement', 'right')
  await expect(detail).toBeInViewport({ ratio: 1 })
  await expect(detail.getByRole('heading')).toHaveText('Coastal survey')
  await expect(detail).toBeInViewport({ ratio: 1 })
  // Only the sheet has this control. Its focus moves to the one that both forms share.
  await expect(next).toBeHidden()
  await expect(back).toBeFocused()
  await page.setViewportSize(compact)
  await expect(detail).toHaveAttribute('data-sheet', '')
  await expect(detail.getByRole('heading', { name: 'Coastal survey' })).toBeVisible()
  expect(await detail.evaluate((node, old) => node === old, original)).toBe(true)
  await back.press('Escape')
  await expect(opener).toBeFocused()
  await expect(opener).toBeInViewport({ ratio: 1 })
})

test('a changing native notice links back to the original action without operating it', async ({
  page,
}) => {
  await open(page)
  const notice = page.locator('#inventory-all-selected')
  await notice.evaluate((element) => {
    const action = document.createElement('button')
    action.type = 'button'
    action.textContent = 'Refine selection'
    action.addEventListener('click', () => element.replaceChildren('Unwanted click'))
    element.classList.remove('hidden')
    element.append(action)
  })
  const review = button(page, 'Review game notice')
  await review.press('Enter')
  await expect(button(page, 'Refine selection')).toBeFocused()
  await expect(page.locator('#actions')).toContainText('All items selected')
  await notice.evaluate((element) => element.classList.add('hidden'))
  await expect(review).toBeHidden()
  await expect(page.locator('[data-meridian-item-scope]')).toBeHidden()
})
