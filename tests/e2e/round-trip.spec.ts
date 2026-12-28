import { expect, type Locator, type Page } from '@playwright/test'
import { audit, button, capture, compact, infotext, receipt, select, tally, test } from './fixture'

const scroll = (page: Page) => page.evaluate(() => window.scrollY)
const top = (control: Locator) => control.evaluate((node) => node.getBoundingClientRect().top)
const bottom = (control: Locator) => control.evaluate((node) => node.getBoundingClientRect().bottom)
const card = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: button(page, 'Inspect ' + name) })

async function open(page: Page) {
  await page.goto('/native-items.html')
  await expect(button(page, 'Inspect Northline 4')).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
  })
}

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse']) {
  for (const viewport of [{ width: 1024, height: 768 }, compact]) {
    test(`${theme} keeps every bearing from two checks to a far location and back at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      if (theme !== 'Nightwatch') {
        const popup = await extension.theme(theme, page)
        await popup.close()
      }
      await page.setViewportSize(viewport)
      await open(page)
      await select(page, 'Northline 4').check()
      await select(page, 'Deepwell').check()

      // Understand a warning.
      const beacon = button(page, 'Inspect Beacon reserve')
      await beacon.scrollIntoViewIfNeeded()
      await beacon.focus()
      const start = await scroll(page)
      await page.keyboard.press('Enter')
      const reading = page.getByRole('dialog', { name: 'Item details' })
      await expect(reading.getByRole('heading')).toHaveText('Beacon reserve')
      const alert = reading.getByText('Low charge')
      await expect(alert).toBeInViewport({ ratio: 1 })
      expect(await top(alert)).toBeLessThan(await top(reading.getByText('Planet')))
      await expect(reading.getByText('Not selected. 2 others are selected')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(beacon).toBeFocused()
      await expect.poll(() => scroll(page)).toBe(start)

      // Compare what is checked, not what was inspected.
      await page.keyboard.press('Alt+c')
      const sheet = page.getByRole('dialog', { name: 'Comparing 2 items' })
      await expect(sheet.getByRole('columnheader')).toHaveText([/Northline 4/, /Deepwell/])
      await expect(button(page, 'Back to items')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
      await expect(beacon).toBeFocused()
      expect(await scroll(page)).toBe(start)

      // Find another location. Its heading stays lit without any motion.
      await button(page, 'Jump to location, 4 locations').click()
      const index = page.getByRole('dialog', { name: 'Jump to location' })
      await expect(index.getByRole('button', { name: /^Farwater/ })).toHaveAttribute(
        'aria-current',
        'location',
      )
      await index.getByRole('button', { name: /^Silver Thread/ }).click()
      await expect(button(page, 'Inspect Gannet')).toBeFocused()
      const heading = page.getByRole('heading', { name: /^Silver Thread/ })
      await expect(heading).toHaveAttribute('data-meridian-here', '')
      await expect(page.locator('[data-meridian-here]')).toHaveCount(1)
      await expect(heading).toBeInViewport({ ratio: 1 })
      const deck = page.locator('meridian-deck')
      expect(await top(heading)).toBeGreaterThanOrEqual((await bottom(deck)) - 1)
      expect(await bottom(heading)).toBeLessThanOrEqual((await top(card(page, 'Gannet'))) + 1)
      const back = button(page, 'Return to Beacon reserve')
      await expect(back).toBeInViewport({ ratio: 1 })
      expect(await scroll(page)).not.toBe(start)
      if (theme === 'Nightwatch') await capture(page, 'return-' + viewport.width)
      if (viewport.width === compact.width) await audit(page, 'meridian-deck', 'meridian-tray')

      // Return to exactly the same card, place and scroll position.
      await page.keyboard.press('Escape')
      await expect(beacon).toBeFocused()
      expect(await scroll(page)).toBe(start)
      await expect(back).toHaveCount(0)
      await expect(select(page, 'Northline 4')).toBeChecked()
      await expect(select(page, 'Deepwell')).toBeChecked()
      await expect(select(page, 'Beacon reserve')).not.toBeChecked()
      await expect(receipt(page)).toBeEmpty()
    })
  }
}

test('several jumps unwind in order, and staying ends the trail', async ({ page }) => {
  await page.setViewportSize(compact)
  await open(page)
  const jump = async (place: RegExp) => {
    await button(page, 'Jump to location, 4 locations').click()
    await page
      .getByRole('dialog', { name: 'Jump to location' })
      .getByRole('button', { name: place })
      .click()
  }
  await button(page, 'Inspect Hearthlight').focus()
  const first = await scroll(page)
  await jump(/^Farwater/)
  const second = await scroll(page)
  await jump(/^Silver Thread/)
  await button(page, 'Return to Beacon reserve').click()
  await expect(button(page, 'Inspect Beacon reserve')).toBeFocused()
  expect(await scroll(page)).toBe(second)
  await button(page, 'Return to Hearthlight').click()
  await expect(button(page, 'Inspect Hearthlight')).toBeFocused()
  expect(await scroll(page)).toBe(first)
  await expect(page.getByRole('button', { name: /^Return to / })).toHaveCount(0)

  await jump(/^Silver Thread/)
  const here = await scroll(page)
  await button(page, 'Stay here').click()
  await expect(page.getByRole('button', { name: /^Return to / })).toHaveCount(0)
  await page.keyboard.press('Escape')
  expect(await scroll(page)).toBe(here)
})

test('a phone sheet keeps the card it describes in the open part of the screen', async ({
  page,
}) => {
  await page.setViewportSize(compact)
  await open(page)
  const opener = button(page, 'Inspect Beacon reserve')
  // Low in the window, where a sheet would cover it.
  await card(page, 'Beacon reserve').evaluate((row) =>
    row.scrollIntoView({ block: 'end', behavior: 'instant' }),
  )
  const start = await scroll(page)
  await opener.click()
  const sheet = page.getByRole('dialog', { name: 'Item details' })
  await expect(sheet).toHaveAttribute('data-sheet', '')
  const deck = page.locator('meridian-deck')
  const expectInTheOpen = async (name: string, whole = true) => {
    await expect(sheet.getByRole('heading')).toHaveText(name)
    const row = card(page, name)
    // A card that is higher than the open part shows what it is, its warning and its slot.
    const need = whole ? row : row.getByText('Slot Utility')
    await expect.poll(async () => (await bottom(need)) <= (await top(sheet))).toBe(true)
    expect(await top(row)).toBeGreaterThanOrEqual(await bottom(deck))
  }
  await expectInTheOpen('Beacon reserve', false)
  await button(page, 'Next item').click()
  await expectInTheOpen('Emberhand')
  await button(page, 'Next item').click()
  await expectInTheOpen('Coastal survey')
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
  await expect.poll(() => scroll(page)).toBe(start)
})

test('a comparison follows new checks and gives focus back when it has to end', async ({
  page,
}) => {
  await open(page)
  await select(page, 'Northline 4').check()
  await select(page, 'Hearthlight').check()
  const compare = button(page, 'Compare 2 items')
  await compare.click()
  const sheet = page.getByRole('dialog', { name: /^Comparing/ })
  // Both are ready, so the equal row steps back. The type and the slot tell them apart.
  await expect(sheet.getByRole('rowheader')).toHaveText([
    /^Type/,
    /^Status/,
    /^Location/,
    /^Slot/,
    /^Info/,
  ])
  await expect(sheet.getByRole('row', { name: /^Status/ })).toContainText('Same')
  await expect(sheet.getByRole('row', { name: /^Slot/ })).not.toContainText('Same')
  // The list is live behind the sheet.
  await select(page, 'Gannet').check()
  await expect(sheet).toHaveAccessibleName('Comparing 3 items')
  await expect(sheet.getByRole('columnheader')).toHaveText([/Northline/, /Hearthlight/, /Gannet/])
  await select(page, 'Gannet').uncheck()
  await expect(sheet).toHaveAccessibleName('Comparing 2 items')
  await button(page, 'Back to items').focus()
  await select(page, 'Hearthlight').evaluate((check: HTMLInputElement) => check.click())
  await expect(sheet).toHaveCount(0)
  await expect(button(page, 'Check one more to compare')).toBeDisabled()
  // The button that opened it is disabled now. Focus lands on gear, never on the page.
  await expect(
    page.getByRole('button', { name: /^Inspect / }).and(page.locator(':focus')),
  ).toHaveCount(1)
})

for (const viewport of [{ width: 1366, height: 768 }, { width: 760, height: 620 }, compact]) {
  test(`the dock never hides the gear that raised it at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await open(page)
    const pane = page.locator('.inventory_action_pane')
    // Take the lowest card that is completely in view and check it.
    const name = await page.locator('tr.inventory_entity_row').evaluateAll((rows) => {
      const visible = rows
        .filter((row) => row.getBoundingClientRect().bottom <= innerHeight - 4)
        .sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)
      return visible[0]?.getAttribute('data-name') ?? ''
    })
    const check = select(page, name)
    await check.check()
    await expect(tally(page, '1 selected')).toBeVisible()
    await expect.poll(async () => (await bottom(card(page, name))) <= (await top(pane))).toBe(true)
    const token = page.getByRole('button', { name: 'Find ' + name })
    await expect(token).toBeInViewport({ ratio: 1 })

    // At the end of the page the pane rests in the form again and covers nothing.
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    )
    const list = page.locator('[data-meridian-item-list]')
    await expect.poll(async () => (await bottom(list)) <= (await top(pane)) + 1).toBe(true)
    const note = await infotext(page)
    await note.fill('Survey reserve')
    const process = button(page, 'Process')
    const place = await process.boundingBox()
    await process.click()
    await expect(receipt(page)).toHaveText('Updated 1 selected')
    await expect(receipt(page)).toBeInViewport({ ratio: 1 })
    // A receipt never pushes the button that asked for it.
    expect(await process.boundingBox()).toEqual(place)
    await check.uncheck()
    await expect(pane).not.toHaveAttribute('data-meridian-docked')
    await expect(page.locator('meridian-tray')).toBeHidden()
  })
}

test('a token finds its card without changing the selection', async ({ page }) => {
  await page.setViewportSize(compact)
  await open(page)
  await select(page, 'Northline 4').check()
  await select(page, 'Coastal survey').check()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.getByRole('button', { name: 'Find Coastal survey' }).click()
  // The check itself has the focus, so Space clears it without another search for it.
  await expect(select(page, 'Coastal survey')).toBeFocused()
  await expect(card(page, 'Coastal survey')).toBeInViewport({ ratio: 1 })
  await expect(select(page, 'Coastal survey')).toBeChecked()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Escape')
  expect(await scroll(page)).toBe(0)
})
