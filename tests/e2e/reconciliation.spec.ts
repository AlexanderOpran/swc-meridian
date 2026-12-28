import { expect } from '@playwright/test'
import { button, select, test } from './fixture'

const items = '/native-items.html'

test('frame changes release only validated surfaces and recover via the original nodes', async ({
  page,
}) => {
  await page.goto(items)
  const bridge = page.locator('meridian-bridge')
  const listing = page.locator('[data-meridian-item-list]')
  await expect(bridge).toHaveCount(1)
  const rail = page.getByRole('navigation', { name: 'Inventory' })
  await rail.evaluate((node) => node.classList.remove('swc-content-rightmenu'))
  await expect(bridge).toHaveCount(0)
  await expect(listing).toHaveCount(1)
  await rail.evaluate((node) => node.classList.add('swc-content-rightmenu'))
  await expect(bridge).toHaveCount(1)
  const header = page.locator('.swc_header')
  await header.evaluate((el) => el.setAttribute('inert', ''))
  await expect(bridge).toHaveCount(0)
  await header.evaluate((el) => el.removeAttribute('inert'))
  await expect(bridge).toHaveCount(1)
  await expect(button(page, 'Inspect Deepwell')).toHaveCount(1)
})

test('an unrelated announcement preserves a typed search, focus and inspected item', async ({
  page,
}) => {
  await page.goto(items)
  await button(page, 'Inspect Deepwell').press('Enter')
  const search = page.getByRole('searchbox', { name: 'Find an item' })
  await search.fill('filter')
  await page
    .locator('.inventory_header img')
    .first()
    .evaluate((el) => {
      el.style.outlineColor = 'transparent'
    })
  await page.locator('.header_alertcontainer').evaluate((el) => {
    const table = document.createElement('table')
    table.insertRow().insertCell().textContent = 'New notice'
    el.append(table)
  })
  await expect(search).toHaveValue('filter')
  await expect(search).toBeFocused()
  await expect(button(page, 'Inspect Deepwell')).toHaveAttribute('aria-current', 'true')
  await expect(page.getByText('New notice')).toBeVisible()
})

test('a cloned row and menu receive one working control each and roll back cleanly', async ({
  page,
  extension,
}) => {
  await page.goto(items)
  const item = button(page, 'Inspect Deepwell')
  await expect(item).toHaveCount(1)
  await select(page, 'Deepwell').check()
  const icon = page.locator('#inventorypersonal .itemsIcon')
  const marks = icon.locator('svg[data-meridian-insignia]')
  await expect(marks).toHaveCount(1)
  await item.evaluate((node) => {
    const row = node.closest('tr')
    if (!row) throw new Error('Missing fixture row')
    const copy = row.cloneNode(true)
    row.replaceWith(copy)
  })
  await icon.evaluate((node) => {
    const entry = node.closest('.inventory-item')
    if (!entry) throw new Error('Missing fixture category')
    entry.replaceWith(entry.cloneNode(true))
  })
  await expect(item).toHaveCount(1)
  await item.press('Enter')
  await expect(item).toHaveAttribute('aria-current', 'true')
  await expect(marks).toHaveCount(1)
  await expect(select(page, 'Deepwell')).toBeChecked()
  const popup = await extension.open('popup')
  await popup.getByRole('switch', { name: 'Meridian enabled' }).click()
  await expect(
    page.locator(
      'meridian-bridge, [data-meridian-route], [data-meridian-current], [data-meridian-owned], [data-meridian-inspecting], [data-meridian-check]',
    ),
  ).toHaveCount(0)
  await expect(select(page, 'Deepwell')).toBeChecked()
  await expect(icon).toHaveAttribute('aria-label', 'View Items')
})

test('inventory reattaches after a native update arrives over two different turns', async ({
  page,
}) => {
  await page.goto(items)
  const rows = page.locator('tr.inventory_entity_row')
  const form = page.locator('form[name="inventory"]')
  // The header around the page may stay. The search field belongs to the inventory.
  const deck = page.locator('meridian-deck').getByRole('searchbox', { name: 'Find an item' })
  const marks = page.locator('[data-meridian-item], .inventory [data-meridian-owned]')
  await expect(deck).toHaveCount(1)
  await rows.first().evaluate((el) => el.setAttribute('data-id', 'new-item'))
  await expect(deck).toHaveCount(0)
  await expect(marks).toHaveCount(0)
  await rows
    .first()
    .locator('.id-selector')
    .evaluate((el) => el.setAttribute('value', 'new-item'))
  await expect(deck).toHaveCount(1)
  await form.evaluate((el) => el.setAttribute('id', 'another-form'))
  await expect(deck).toHaveCount(0)
  await expect(marks).toHaveCount(0)
  await form.evaluate((el) => el.setAttribute('id', 'inventory-form'))
  await expect(deck).toHaveCount(1)
  await expect(button(page, 'Inspect Northline 4')).toHaveCount(1)
})

test('a native icon variant takes precedence over an ordinary category mark', async ({ page }) => {
  await page.goto(items)
  const icon = page.locator('#inventorypersonal .rawmatIcon')
  const marks = icon.locator('svg[data-meridian-insignia]')
  await expect(marks).toHaveCount(1)
  await icon.evaluate((node) => node.classList.add('status'))
  await expect(marks).toHaveCount(0)
  await icon.evaluate((node) => node.classList.remove('status'))
  await expect(marks).toHaveCount(1)
  await icon.evaluate((node) => node.setAttribute('title', 'Priority cargo'))
  await expect(marks).toHaveCount(0)
  await icon.evaluate((node) => node.removeAttribute('title'))
  await expect(marks).toHaveCount(1)
  await icon.evaluate((node) => node.append(document.createElement('span')))
  await expect(marks).toHaveCount(0)
  await icon.locator('span').evaluate((node) => node.remove())
  await expect(marks).toHaveCount(1)
})
