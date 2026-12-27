import { expect, type Page } from '@playwright/test'
import { audit, button, capture, compact, select, test } from './fixture'

async function open(page: Page) {
  await page.goto('/native-items.html')
  const deck = page.locator('meridian-deck')
  await expect(deck).toHaveCount(1)
  await expect(page.locator('tr.inventory_entity_row button[data-meridian-owned]')).toHaveCount(15)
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
  await expect(deck.getByText(/2 highlighted/)).toContainText('0 of 3 checked here match.')
  await search.fill('')
  await button(page, 'Filter').first().click()
  await page
    .getByRole('form', { name: 'Filter items' })
    .getByRole('combobox')
    .selectOption({ label: 'Ready' })
  await button(page, 'Done').click()
  const compare = button(page, 'Compare 2 selected here')
  await expect(compare).toBeVisible()
  await search.fill('Northline')
  await page.getByRole('link', { name: 'Actions', exact: true }).first().click()
  const actions = page.locator('#actions')
  const scope = actions.locator('[data-meridian-item-scope]')
  await expect(scope).toBeInViewport()
  await expect(scope).toContainText('2 selected on this page')
  await expect(scope).toContainText('This filter hides 1 selected item.')
  await capture(page, 'hidden-selection-actions')
  const group = actions.getByRole('textbox', { name: 'Group name' })
  await group.fill('All three')
  const review = scope.getByRole('button', { name: 'Compare 2 visible items' })
  await review.focus()
  const position = await page.evaluate(() => window.scrollY)
  await review.press('Enter')
  const items = deck.getByRole('table', { name: 'Comparing 2 visible items' })
  await expect(items.getByRole('rowheader')).toHaveCount(2)
  await expect(items.getByText('Deepwell')).toHaveCount(0)
  await expect(items.getByRole('columnheader', { name: 'Location' })).toHaveCount(1)
  await button(page, 'Back to items').press('Enter')
  await expect(review).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(position)
  await expect(group).toHaveValue('All three')
  await expect(search).toHaveValue('Northline')
  await expect(scope).toBeInViewport()
  await button(page, 'Assign group to selection').click()
  await expect(actions.getByRole('status')).toContainText('Updated 3 selected')
  await button(page, 'Filter').first().click()
  await page
    .getByRole('form', { name: 'Filter items' })
    .getByRole('combobox')
    .selectOption({ label: 'All items' })
  await button(page, 'Done').click()
  await expect(scope.getByText('3 selected on this page', { exact: true })).toBeVisible()
  await expect(scope.getByRole('button', { name: 'Compare 3 visible items' })).toBeVisible()
  await expect(button(page, 'Review game notice')).toBeHidden()
  await expect(button(page, 'Compare 3 selected here')).toHaveCount(1)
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
      await expect(deck.getByText('1 checked in hidden rows')).toBeVisible()
      await expect(button(page, 'Compare 2 selected here')).toHaveCount(0)
      await expect(page.locator('#actions')).toContainText('1 more checked in hidden rows')
      const search = deck.getByRole('searchbox')
      await search.fill('Deepwell')
      await expect(deck.getByText('No matches on this page.', { exact: false })).toBeVisible()
      await search.fill('')
      await element.evaluate((node) => {
        if (!(node instanceof HTMLElement)) throw new Error('Missing fixture control')
        node.classList.remove('hidden')
        node.style.removeProperty('display')
        node.style.removeProperty('visibility')
        node.hidden = false
      })
      await expect(row).toBeVisible()
      await expect(button(page, 'Compare 2 selected here')).toBeVisible()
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
  const shortcut = page.locator('meridian-bridge').getByRole('link', { name: 'Ships', exact: true })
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
  await expect(deck.getByText(/1 highlighted/)).toBeVisible()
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
  await expect(deck).toHaveCount(0)
  await tab.evaluate((node) => node.classList.add('active'))
  await expect(deck).toHaveCount(1)
  await expect(page.locator('tr.inventory_entity_row button[data-meridian-owned]')).toHaveCount(15)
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
  await expect(deck).toHaveCount(0)
  await expect(check).toBeChecked()
  await expect(page.locator('[data-meridian-item-scope]')).toHaveCount(0)
  await check.evaluate((node) => node.removeAttribute('form'))
  await expect(deck).toHaveCount(1)
  await expect(check).toBeChecked()
  await expect(deck.getByText('1 selected here', { exact: true })).toBeVisible()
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
  await expect(panel.getByText('Not selected for actions')).toBeVisible()
  await expect(panel.getByText('Replace filter').locator('svg')).toHaveCount(1)
  await expect(button(page, 'Back to items')).toBeFocused()
  await expect(select(page, 'Deepwell')).not.toBeChecked()
  await expect(panel).toBeInViewport({ ratio: 1 })
  await expect(panel).toHaveAttribute('data-placement', 'right')
  const edge = await opener.evaluate((node) => node.getBoundingClientRect().right)
  expect(await panel.evaluate((node) => node.getBoundingClientRect().left)).toBeGreaterThan(edge)
  expect(await list.evaluate((node) => node.getBoundingClientRect().width)).toBe(width)
  const labels = list.locator('button[data-meridian-owned] span')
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
  await audit(page, 'meridian-deck', 'meridian-item-detail')
  const compare = button(page, 'Compare 2 selected here')
  await compare.press('Enter')
  await expect(panel).toHaveCount(0)
  await expect(opener).toHaveAttribute('aria-expanded', 'false')
  await expect(deck.getByRole('region', { name: 'Compare selected items' })).toBeVisible()
  await expect(deck.getByRole('rowheader')).toHaveCount(2)
  await expect(deck.getByText('Deepwell')).toHaveCount(0)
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
  await opener.focus()
  await opener.press('Enter')
  await next.focus()
  const original = await detail.elementHandle()
  await page.setViewportSize(compact)
  await expect(detail).toHaveAttribute('data-sheet', '')
  await expect(detail.getByRole('heading', { name: 'Coastal survey' })).toBeVisible()
  await expect(next).toBeFocused()
  await page.setViewportSize({ width: 1366, height: 768 })
  // On the rightmost shelf the reading should flip to the free edge.
  await expect(detail).toHaveAttribute('data-placement', 'left')
  await expect(detail).toBeInViewport({ ratio: 1 })
  await expect(detail.getByRole('heading')).toHaveText('Coastal survey')
  await expect(detail).toBeInViewport({ ratio: 1 })
  await expect(next).toBeFocused()
  await page.setViewportSize(compact)
  await expect(detail).toHaveAttribute('data-sheet', '')
  await expect(detail.getByRole('heading', { name: 'Coastal survey' })).toBeVisible()
  expect(await detail.evaluate((node, old) => node === old, original)).toBe(true)
  await next.press('Escape')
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
