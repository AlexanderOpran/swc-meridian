import { expect, type Page } from '@playwright/test'
import {
  audit,
  button,
  capture,
  closeLog,
  compact,
  expectAlignedColumns,
  select,
  test,
  viewports,
} from './fixture'

const path = '/native-items.html'

function itemDetails(page: Page) {
  return page.locator('meridian-item-detail').getByRole('dialog', { name: 'Item details' })
}

async function openItems(page: Page) {
  await page.goto(path)
  const deck = page.locator('meridian-deck')
  await expect(deck.getByRole('heading', { name: 'Items', exact: true })).toBeVisible()
  await expect(
    page.locator('td.inventory_image').getByRole('button', { name: /^Inspect / }),
  ).toHaveCount(15)
  await expect
    .poll(() =>
      page
        .locator('img.blockImage')
        .evaluateAll(
          (images) =>
            images.filter((image) => image instanceof HTMLImageElement && image.naturalWidth > 0)
              .length,
        ),
    )
    .toBe(15)
  return deck
}

for (const viewport of viewports) {
  test(`item comparison keeps the native list in flow at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    const deck = await openItems(page)
    const compare = button(page, 'Compare 2 selected here')
    await select(page, 'Northline 4').check()
    await expect(compare).toHaveCount(0)
    await select(page, 'Deepwell').check()
    await expect(compare).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 0))
    await capture(page, `items-${viewport.width}`)
    if (viewport.width > compact.width) {
      await button(page, 'List').click()
      await expectAlignedColumns(page.locator('tr.inventory_entity_row'))
      await capture(page, `list-${viewport.width}`)
      await button(page, 'By location').click()
      await expect(button(page, 'By location')).toHaveAttribute('aria-pressed', 'true')
      await expect(select(page, 'Deepwell')).toBeChecked()
    }
    if (viewport.width === 1366) await audit(page, 'meridian-deck')

    await compare.press('Enter')
    await expect(itemDetails(page)).toHaveCount(0)
    await expect(button(page, 'Back to items')).toBeFocused()
    await expect(deck.getByRole('rowheader', { name: /Northline 4/ })).toBeVisible()
    await expect(deck.getByRole('rowheader', { name: /Deepwell/ })).toBeVisible()
    const artwork = deck.getByRole('rowheader').locator('canvas')
    await expect(artwork).toHaveCount(2)
    await expect(artwork.first()).toHaveJSProperty('width', 112)
    await expect(artwork.last()).toHaveAttribute('aria-hidden', 'true')
    await expect(deck.getByText('Replace filter')).toBeVisible()
    await expect(deck.getByText('Hearthlight')).toHaveCount(0)
    const bottom = await deck.evaluate((node) => node.getBoundingClientRect().bottom)
    const top = await page
      .locator('.inventory')
      .evaluate((node) => node.getBoundingClientRect().top)
    expect(bottom).toBeLessThanOrEqual(top + 1)
    await capture(page, `compare-items-${viewport.width}`)
    if (viewport.width === compact.width) await audit(page, 'meridian-deck')
    await button(page, 'Back to items').click()
    await expect(compare).toBeFocused()
    await expect(select(page, 'Northline 4')).toBeChecked()
    await expect(select(page, 'Deepwell')).toBeChecked()
  })
}

test('inventory shortcuts preserve the local destinations and leave other categories native', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1050, height: 768 })
  await openItems(page)
  const deck = page.locator('meridian-bridge')
  const native = page.locator('#inventorypersonal')
  await Promise.all(
    ['Ships', 'Vehicles', 'Items', 'Droids'].map(async (name) => {
      const link = { name, exact: true }
      const source = await native.getByRole('link', link).getAttribute('href')
      expect(source).toBe(`?entityType=${name}`)
      const shortcut = deck.getByRole('link', link)
      await expect(shortcut).toBeVisible()
      await expect(shortcut).toHaveJSProperty(
        'href',
        new URL(`?entityType=${name}`, page.url()).href,
      )
    }),
  )
  await expect(deck.getByRole('link', { name: 'Items', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  const navigate = button(page, 'Navigate')
  await navigate.press('Enter')
  await expect(deck.getByRole('searchbox', { name: 'Find a destination' })).toBeFocused()
  await expect(deck.getByRole('link', { name: 'Raw Materials' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(deck.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(navigate).toBeFocused()
  await expect(deck.getByRole('link', { name: 'Raw Materials' })).toHaveCount(0)
  await deck.getByRole('link', { name: 'Vehicles', exact: true }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Vehicles' })).toBeVisible()
  await expect(deck.getByRole('link', { name: 'Vehicles', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.locator('[data-meridian-items], meridian-item-detail')).toHaveCount(0)
  await expect(deck.getByRole('searchbox', { name: 'Find an item' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Return to items' }).click()
  await expect(button(page, 'Inspect Northline 4')).toHaveCount(1)
})

test('item search highlights without narrowing native actions, including at 200% zoom', async ({
  page,
  extension,
}) => {
  const deck = await openItems(page)
  await button(page, 'List').click()
  await extension.zoom200(page)
  const search = deck.getByRole('searchbox', { name: 'Find an item' })
  const hits = page.locator('tr[data-meridian-match]')
  await search.fill('REBREATHER')
  await expect(hits).toHaveCount(3)
  await expect(hits.first()).toContainText('Deepwell')
  await expect(page.locator('tr.inventory_entity_row:visible')).toHaveCount(15)
  await search.press('Enter')
  const detail = itemDetails(page)
  await expect(detail).toBeInViewport({ ratio: 1 })
  await expect(detail.getByRole('heading', { name: 'Deepwell' })).toBeVisible()
  await expect(detail.getByText('Replace filter')).toBeVisible()
  await expect(detail.getByText('Dock 3')).toBeVisible()
  await expect(button(page, 'Previous item')).toBeDisabled()
  await button(page, 'Next item').press('Enter')
  await expect(detail.getByRole('heading', { name: 'Gannet' })).toBeVisible()
  await expect(button(page, 'Next item')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(detail.getByRole('heading', { name: 'Sounding bell' })).toBeVisible()
  await expect(button(page, 'Previous item')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(detail).toHaveCount(0)
  await expect(search).toBeFocused()
  await search.fill('No matches')
  await expect(hits).toHaveCount(0)
  await expect(page.locator('tr.inventory_entity_row:visible')).toHaveCount(15)
  await button(page, 'Clear search').click()
  await expect(search).toHaveValue('')
  await page.evaluate(() => window.scrollTo(0, 0))
  await capture(page, 'items-zoom-200')
})

test('inspecting a deep item and using the log preserves focus, selection and scroll', async ({
  page,
  extension,
}) => {
  await page.setViewportSize(compact)
  await openItems(page)
  const detail = itemDetails(page)
  const selection = select(page, 'Coastal survey')
  await selection.check()
  const opener = button(page, 'Inspect Coastal survey')
  await opener.scrollIntoViewIfNeeded()
  await opener.focus()
  const scroll = () => page.evaluate(() => window.scrollY)
  const top = await scroll()
  expect(top).toBeGreaterThan(0)
  await page.keyboard.press('Enter')
  await expect(button(page, 'Back to items')).toBeFocused()
  await expect(detail).toHaveAttribute('data-sheet', '')
  await expect(detail.getByRole('heading', { name: 'Coastal survey' })).toBeVisible()
  await expect(detail.getByText('Low charge')).toBeVisible()
  await capture(page, 'inspect-item-390')
  const launch = button(page, 'Open Captain’s Log')
  await launch.focus()
  const inspectionTop = await scroll()
  const log = await extension.launchLog(launch)
  await log.setViewportSize(compact)
  await button(log, 'New note').press('Enter')
  await log.getByRole('textbox', { name: 'Title', exact: true }).fill('Before the next survey')
  await log.getByRole('textbox', { name: 'Label', exact: true }).fill('Coastal survey')
  const body = log.getByRole('textbox', { name: 'Note', exact: true })
  const text = 'Pack a spare power cell before heading out.'
  await body.fill(text)
  await body.press('Control+s')
  await expect(log.getByRole('status')).toHaveText('Saved on this device')
  await log.reload()
  await log.getByRole('button', { name: /Before the next survey/ }).press('Enter')
  await expect(body).toHaveValue(text)
  await closeLog(log)
  await expect(page.getByText(text)).toHaveCount(0)
  await expect(launch).toBeFocused()
  await expect.poll(scroll).toBe(inspectionTop)
  await page.keyboard.press('Escape')
  await expect(detail).toHaveCount(0)
  await expect(opener).toBeFocused()
  await expect.poll(scroll).toBe(top)
  await expect(selection).toBeChecked()
})

test('native item rename, group values and original checkboxes survive switching Meridian off and on', async ({
  page,
  extension,
}) => {
  await openItems(page)
  const check = select(page, 'Northline 4')
  const original = await check.elementHandle()
  const group = page.getByRole('textbox', { name: 'Group name' })
  const assign = button(page, 'Assign group to selection')
  await expect(assign).toBeDisabled()
  await check.check()
  await select(page, 'Deepwell').check()
  await group.fill('Survey reserve')
  await button(page, 'Rename Deepwell').click()
  const name = page.getByRole('textbox', { name: 'Item name' })
  await name.fill('Deepwell II')
  const popup = await extension.open('popup')
  const master = popup.getByRole('switch', { name: 'Meridian enabled' })
  await master.click()
  await expect(
    page.locator('meridian-deck, [data-meridian-items], [data-meridian-owned]'),
  ).toHaveCount(0)
  await expect(name).toHaveValue('Deepwell II')
  await expect(group).toHaveValue('Survey reserve')
  // A native checkbox without a name should gain one only while enhanced.
  const native = page.locator('input.id-selector').first()
  await native.evaluate((input) => {
    input.removeAttribute('aria-label')
    input.removeAttribute('title')
  })
  await master.click()
  await expect(button(page, 'Compare 2 selected here')).toHaveCount(1)
  expect(await check.evaluate((node, old) => node === old, original)).toBe(true)
  await expect(check).toBeChecked()
  await name.press('Enter')
  await expect(button(page, 'Inspect Deepwell II')).toBeVisible()
  await expect(select(page, 'Deepwell II')).toBeChecked()
  await assign.click()
  await expect(page.getByRole('status', { name: 'Inventory feedback' })).toHaveText(
    'Updated 2 selected · Survey reserve',
  )
  await master.click()
  await expect(page.locator('meridian-deck')).toHaveCount(0)
  await expect(native).not.toHaveAttribute('aria-label')
})

test('native updates and filters refresh item details without duplicating controls', async ({
  page,
}) => {
  await openItems(page)
  const detail = itemDetails(page)
  const untouched = button(page, 'Inspect Deepwell')
  const before = await untouched.elementHandle()
  await button(page, 'Inspect Northline 4').click()
  await expect(detail.getByText('Ready')).toBeVisible()
  // Model an arriving native update without a pointer press outside the popup.
  await button(page, 'Simulate update').dispatchEvent('click')
  await expect(detail.getByText('Low charge')).toBeVisible()
  await expect(button(page, 'Back to items')).toBeFocused()
  expect(await untouched.evaluate((node, old) => node === old, before)).toBe(true)
  await capture(page, 'items-updated')
  await button(page, 'Back to items').click()
  await button(page, 'Filter').first().click()
  const filter = page.getByRole('form', { name: 'Filter items' })
  await filter.getByRole('combobox').selectOption({ label: 'Needs attention' })
  await button(page, 'Done').click()
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(5)
  await expect(button(page, 'Inspect Hearthlight')).toHaveCount(0)
  await expect(untouched).toHaveCount(1)
})

test('empty and malformed item inventories keep native content usable', async ({ page }) => {
  await page.goto(`${path}?case=empty`)
  await expect(page.getByText('No items to display.')).toBeVisible()
  await expect(button(page, 'Captain’s Log')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(0)
  await capture(page, 'items-empty')
  await page.goto(`${path}?case=missing`)
  await expect(page.locator('input.id-selector')).toHaveCount(15)
  await button(page, 'Rename Northline 4').click()
  await page.getByRole('textbox', { name: 'Item name' }).press('Escape')
  await expect(button(page, 'Rename Northline 4')).toBeFocused()
  await expect(
    page.locator('meridian-deck, [data-meridian-items], [data-meridian-owned]'),
  ).toHaveCount(0)
})
