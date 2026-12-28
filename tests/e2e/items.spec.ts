import { expect, type Page } from '@playwright/test'
import {
  audit,
  button,
  capture,
  closeLog,
  compact,
  expectAlignedColumns,
  filterBy,
  infotext,
  receipt,
  rename,
  row,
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
        .locator('td.inventory_image img.blockImage')
        .evaluateAll(
          (images) =>
            images.filter((image) => image instanceof HTMLImageElement && image.naturalWidth > 0)
              .length,
        ),
    )
    .toBe(15)
  return deck
}

test('the game’s list of actions has a name while Meridian is on', async ({ page, extension }) => {
  await openItems(page)
  const list = page.locator('#eActionType')
  await expect(list).toHaveAccessibleName('Inventory Actions')
  const settings = await extension.open('popup')
  await settings.getByRole('switch', { name: 'Meridian enabled' }).click()
  await expect(page.locator('meridian-deck')).toHaveCount(0)
  await expect(list).not.toHaveAttribute('aria-label')
})

for (const viewport of viewports) {
  test(`comparing checked gear leaves the native list in place at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await openItems(page)
    const compare = button(page, 'Compare 2 items')
    await select(page, 'Northline 4').check()
    await expect(button(page, 'Check one more to compare')).toBeDisabled()
    await select(page, 'Deepwell').check()
    await expect(compare).toBeInViewport({ ratio: 1 })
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
    if (viewport.width === 1366) await audit(page, 'meridian-deck', 'meridian-tray')

    const position = () =>
      page.locator('tr.inventory_entity_row').evaluateAll((rows) =>
        rows.map((row) => {
          const { top, height } = row.getBoundingClientRect()
          return [top, height]
        }),
      )
    const before = await position()
    await compare.press('Enter')
    await expect(itemDetails(page)).toHaveCount(0)
    await expect(button(page, 'Back to items')).toBeFocused()
    const sheet = page.getByRole('dialog', { name: 'Comparing 2 items' })
    await expect(sheet).toBeInViewport({ ratio: 1 })
    await expect(sheet.getByRole('columnheader')).toHaveText([/Northline 4/, /Deepwell/])
    const artwork = sheet.getByRole('columnheader').locator('canvas')
    await expect(artwork).toHaveCount(2)
    await expect(artwork.first()).toHaveJSProperty('width', 112)
    await expect(artwork.last()).toHaveAttribute('aria-hidden', 'true')
    await expect(sheet.getByText('Replace filter')).toBeVisible()
    await expect(sheet.getByText('Hearthlight')).toHaveCount(0)
    // The sheet stands on the dock. No row moved to make room for it.
    expect(await position()).toEqual(before)
    const bottom = await sheet.evaluate((node) => node.getBoundingClientRect().bottom)
    const dock = await page
      .locator('.inventory_action_pane')
      .evaluate((node) => node.getBoundingClientRect().top)
    expect(Math.abs(bottom - dock)).toBeLessThanOrEqual(2)
    await capture(page, `compare-items-${viewport.width}`)
    if (viewport.width === compact.width) await audit(page, 'meridian-deck', 'meridian-tray')
    await button(page, 'Back to items').click()
    await expect(compare).toBeFocused()
    expect(await position()).toEqual(before)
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
  const rail = page.getByRole('navigation', { name: 'Quick access' })
  const native = page.locator('#inventorypersonal')
  await Promise.all(
    ['Ships', 'Vehicles', 'Items', 'Droids'].map(async (name) => {
      const link = { name, exact: true }
      const source = await native.getByRole('link', link).getAttribute('href')
      expect(source).toBe(`?entityType=${name}`)
      const shortcut = rail.getByRole('link', link)
      await expect(shortcut).toBeVisible()
      await expect(shortcut).toHaveJSProperty(
        'href',
        new URL(`?entityType=${name}`, page.url()).href,
      )
    }),
  )
  await expect(rail.getByRole('link', { name: 'Items', exact: true })).toHaveAttribute(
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
  await rail.getByRole('link', { name: 'Vehicles', exact: true }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Vehicles' })).toBeVisible()
  await expect(rail.getByRole('link', { name: 'Vehicles', exact: true })).toHaveAttribute(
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
  // Enter walks on from the field. The words that led here are never lost.
  await expect(search).toBeFocused()
  await search.press('Enter')
  await expect(detail.getByRole('heading', { name: 'Gannet' })).toBeVisible()
  await expect(button(page, '2 of 3. Open the next match')).toBeVisible()
  await search.press('Enter')
  await expect(detail.getByRole('heading', { name: 'Sounding bell' })).toBeVisible()
  await search.press('Enter')
  await expect(detail.getByRole('heading', { name: 'Deepwell' })).toBeVisible()
  await search.press('Shift+Enter')
  await expect(detail.getByRole('heading', { name: 'Sounding bell' })).toBeVisible()
  await search.press('Escape')
  await expect(detail).toHaveCount(0)
  await expect(search).toBeFocused()
  await expect(search).toHaveValue('REBREATHER')
  await search.press('Escape')
  await expect(search).toHaveValue('')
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

test('an open editor, unsent words and original checkboxes survive switching Meridian off and on', async ({
  page,
  extension,
}) => {
  await openItems(page)
  const check = select(page, 'Northline 4')
  const original = await check.elementHandle()
  await check.check()
  await select(page, 'Deepwell').check()
  const note = await infotext(page)
  await note.fill('Survey reserve')
  const name = await rename(page, 'Deepwell')
  await name.fill('Deepwell II')
  const popup = await extension.open('popup')
  const master = popup.getByRole('switch', { name: 'Meridian enabled' })
  await master.click()
  await expect(
    page.locator('meridian-deck, [data-meridian-items], [data-meridian-owned]'),
  ).toHaveCount(0)
  await expect(name).toHaveValue('Deepwell II')
  await expect(note).toHaveValue('Survey reserve')
  // A native checkbox without a name should gain one only while enhanced.
  const native = page.locator('input.id-selector').first()
  await native.evaluate((input) => {
    input.removeAttribute('aria-label')
    input.removeAttribute('title')
  })
  await master.click()
  await expect(button(page, 'Compare 2 items')).toHaveCount(1)
  expect(await check.evaluate((node, old) => node === old, original)).toBe(true)
  await expect(check).toBeChecked()
  await name.press('Enter')
  await expect(button(page, 'Inspect Deepwell II')).toBeVisible()
  await expect(select(page, 'Deepwell II')).toBeChecked()
  await button(page, 'Process').click()
  await expect(receipt(page)).toHaveText('Updated 2 selected')
  await expect(page.getByText('Info Survey reserve')).toHaveCount(2)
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
  await expect(detail.getByRole('heading', { name: 'Northline 4' })).toBeVisible()
  await expect(detail.getByText('Low charge')).toHaveCount(0)
  // Model an arriving native update without a pointer press outside the popup.
  await button(page, 'Simulate update').dispatchEvent('click')
  await expect(detail.getByText('Low charge')).toBeVisible()
  await expect(button(page, 'Back to items')).toBeFocused()
  expect(await untouched.evaluate((node, old) => node === old, before)).toBe(true)
  await capture(page, 'items-updated')
  await button(page, 'Back to items').click()
  await filterBy(page, 'Needs attention')
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(5)
  await expect(button(page, 'Inspect Hearthlight')).toHaveCount(0)
  await expect(untouched).toHaveCount(1)
})

test('empty and malformed item inventories keep native content and the shell usable', async ({
  page,
}) => {
  await page.goto(`${path}?case=empty`)
  await expect(page.getByText('No items to display.')).toBeVisible()
  // Meridian says why, and puts away the tools that would choose from nothing.
  await expect(page.getByText(/^Gear that you own/)).toBeVisible()
  await expect(page.locator('meridian-tools').getByRole('link', { name: 'Assigned' })).toBeVisible()
  await expect(button(page, 'Select')).toHaveCount(0)
  await expect(page.locator('#actions')).toBeHidden()
  await expect(button(page, 'Captain’s Log')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(0)
  await capture(page, 'items-empty')
  await page.goto(`${path}?entityType=Items&case=missing`)
  await expect(page.locator('input.id-selector')).toHaveCount(15)
  // The game's own bar and its editors are back, because Meridian doesn't know this list.
  await expect(page.locator('.inventory_options').first()).toBeVisible()
  const words = row(page, 'Northline 4').getByText('Northline 4', { exact: true })
  await words.click()
  await page.getByRole('textbox', { name: 'Item name' }).press('Escape')
  await expect(words).toBeVisible()
  await expect(page.locator('[data-meridian-items], [data-meridian-item]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Inspect / })).toHaveCount(0)
  await expect(
    page.locator('meridian-stations').getByRole('link', { name: 'Items', exact: true }),
  ).toHaveAttribute('aria-current', 'page')
})
