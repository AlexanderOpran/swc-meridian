import { expect, type Locator, type Page } from '@playwright/test'
import { audit, compact, select, test, viewports } from './fixture'

const url = '/native-screens.html?view=Party'
const layout = (page: Page) => page.locator('.cockpit_layout')
const party = (page: Page) => page.getByRole('region', { name: 'My Party' })
const near = (page: Page) => page.getByRole('region', { name: 'Here, not in your party' })
const desk = (page: Page) => page.getByRole('region', { name: 'Orders' })
const plate = (page: Page, name: string) =>
  page.locator('meridian-screen').getByRole('listitem').filter({ hasText: name }).first()
const key = (page: Page, words: string, name: string) =>
  plate(page, name).getByRole('button', { name: new RegExp(`^${words}\\s*: ${name}$`) })
const order = (page: Page, name: string) =>
  desk(page).locator('.orders').getByRole('button', { name, exact: true })
const send = (page: Page, name: string) =>
  desk(page).locator('.briefing').getByRole('button', { name, exact: true })

/** Every state of the original page that a press could change. */
const original = (page: Page) =>
  page.evaluate(() => ({
    party: [...document.querySelectorAll('.in_my_party strong')].map((name) => name.textContent),
    checked: [
      ...document.querySelectorAll<HTMLInputElement>('.cockpit_layout [name="entity[]"]:checked'),
    ].map((box) => box.closest('.item_box')?.querySelector('strong')?.textContent),
    order: document.querySelector<HTMLSelectElement>('#subaction')?.value,
    answer: document.querySelector('#flashmsgArea')?.textContent?.trim(),
  }))

/** Counts how often the original form is sent, because one press must stay one. */
const countSends = (page: Page) =>
  page.evaluate(() => {
    document.addEventListener(
      'submit',
      () => {
        document.documentElement.dataset.sent = String(
          Number(document.documentElement.dataset.sent ?? 0) + 1,
        )
      },
      true,
    )
  })
const sends = (page: Page) =>
  page.evaluate(() => Number(document.documentElement.dataset.sent ?? 0))

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of viewports)
    test(`Party takes people in and lets them go in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(url)
      await expect(layout(page)).toBeHidden()
      await expect(party(page)).toContainText(/4\s*with you.*7\.5\s*slots free/)
      await expect(plate(page, 'Rusk Adair')).toContainText(/HP\s*46 \/ 80/)
      await audit(page, 'meridian-screen')
      await key(page, 'Add to Party', 'Teo Lindqvist').click()
      await expect(party(page)).toContainText(/5\s*with you.*6\.5\s*slots free/)
      expect((await original(page)).party).toContain('Teo Lindqvist')
      await key(page, 'Kick from Party', 'Rusk Adair').click()
      await expect(near(page)).toContainText('Rusk Adair')
      expect((await original(page)).party).not.toContain('Rusk Adair')
      // The hand goes on with whoever stands there now.
      await expect(key(page, 'Kick from Party', 'Nessa Brandt')).toBeFocused()
      await select(page, 'Halden Roe').click()
      if (viewport.width === compact.width)
        await desk(page).getByRole('button', { name: 'Orders' }).click()
      await order(page, 'Kick from Party').click()
      await audit(page, 'meridian-screen')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    })

test('an order says whom it reaches and is sent once', async ({ page }) => {
  await page.goto(url)
  await countSends(page)
  await select(page, 'Rusk Adair').click()
  await select(page, 'Juniper').click()
  await select(page, 'Halden Roe').click()
  expect((await original(page)).checked).toEqual(['Rusk Adair', 'Juniper', 'Halden Roe'])
  // The page starts on “Kick from Party”. Nothing is chosen here until the player does it.
  await expect(send(page, 'Process')).toBeDisabled()
  await order(page, 'Pickup Only').click()
  await expect(desk(page)).toContainText('For Rusk Adair and Halden Roe')
  await expect(desk(page)).toContainText('Juniper is not an NPC')
  await order(page, 'Kick from Party').click()
  await expect(desk(page)).toContainText('For Rusk Adair and Juniper')
  await expect(desk(page)).toContainText('Halden Roe is not in your party')
  await expect(send(page, 'Kick from Party')).toHaveClass(/danger/)
  await desk(page).getByRole('button', { name: 'Uncheck Halden Roe' }).click()
  await expect(select(page, 'Halden Roe')).not.toBeChecked()
  expect(await original(page)).toMatchObject({ checked: ['Rusk Adair', 'Juniper'], order: 'kick' })
  expect(await sends(page)).toBe(0)
  await send(page, 'Kick from Party').click()
  await expect(desk(page)).toContainText('Your order reached Rusk Adair, Juniper.')
  expect(await sends(page)).toBe(1)
  expect(await original(page)).toMatchObject({ party: ['Nessa Brandt', 'Plumb 12'], checked: [] })
})

test('a tactic is for the whole party and needs no checks', async ({ page }) => {
  await page.goto(url)
  await order(page, 'Focus Fire').click()
  await expect(desk(page)).toContainText('Your whole party: Rusk Adair, Nessa Brandt and 2 more')
  await expect(send(page, 'Focus Fire')).toBeEnabled()
  const tactic = party(page).getByRole('button', { name: 'Spread Fire' })
  await tactic.click()
  await expect(party(page).getByRole('button', { name: 'Focus Fire' })).toBeVisible()
  await expect(page.locator('.positionTacticSelector')).toHaveAttribute('data-tactic', 'focus')
})

test('selecting all follows the original page and pointing at someone checks nobody', async ({
  page,
}) => {
  await page.goto(url)
  await plate(page, 'Old Thistle').hover()
  await expect(party(page).locator('.bench .guest.chair')).toHaveCount(2)
  await plate(page, 'Bram Tessel').hover()
  await expect(party(page).locator('.bench .guest.chair')).toHaveCount(0)
  expect((await original(page)).checked).toEqual([])
  await party(page).getByRole('button', { name: 'Select all' }).click()
  await expect(party(page).getByRole('checkbox', { checked: true })).toHaveCount(4)
  await expect(near(page).getByRole('checkbox', { checked: true })).toHaveCount(0)
})

test('a full party says how many slots are missing and leaves the refusal to the page', async ({
  page,
}) => {
  await page.goto(url + '&case=full')
  await expect(party(page)).toContainText(/0\s*slots free/)
  await expect(plate(page, 'Oren Pike')).toContainText('1 too many')
  // The answer shows even while someone is checked.
  await select(page, 'Rusk Adair').click()
  await key(page, 'Add to Party', 'Oren Pike').click()
  await expect(desk(page)).toContainText('There are not enough slots left in your party.')
  await page.goto(url + '&case=solo')
  await expect(party(page)).toContainText(/0\s*with you.*12\s*slots free/)
  await expect(near(page)).toContainText('Nobody else is at the same location as you.')
})

test('the list of others is found by words and walked by arrows', async ({ page }) => {
  await page.goto(url)
  await key(page, 'Add to Party', 'Halden Roe').focus()
  await page.keyboard.press('ArrowDown')
  await expect(key(page, 'Add to Party', 'Teo Lindqvist')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(key(page, 'Add to Party', 'Halden Roe')).toBeFocused()
  const search = near(page).getByRole('searchbox', { name: 'Find someone here' })
  await search.fill('surveyor')
  await expect(near(page).getByRole('listitem')).toHaveCount(2)
  await search.fill('nobody at all')
  await near(page).getByRole('button', { name: 'Show all' }).first().click()
  await expect(near(page).getByRole('listitem')).toHaveCount(7)
})

test('orders fold behind one key in a small window', async ({ page }) => {
  await page.setViewportSize(compact)
  await page.goto(url)
  const opener = desk(page).getByRole('button', { name: 'Orders' })
  await expect(order(page, 'Board Entity')).toBeHidden()
  await opener.click()
  await expect(order(page, 'Board Entity')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(order(page, 'Board Entity')).toBeHidden()
  await expect(opener).toBeFocused()
})

test('the original Party page is one press away and an unknown one stays as it is', async ({
  page,
}) => {
  await page.goto(url)
  const toggle = page.getByRole('button', { name: 'Original page' })
  await toggle.click()
  await expect(layout(page)).toBeVisible()
  await expect(party(page)).toHaveCount(0)
  await toggle.click()
  await expect(layout(page)).toBeHidden()
  await page.goto('/native-items.html?view=Party')
  await expect(page.locator('meridian-stations, meridian-bridge').first()).toBeAttached()
  await expect(page.locator('meridian-screen')).toHaveCount(0)
})

test('Party controls stay in place in every state', async ({ page }) => {
  await page.goto(url)
  await expect(plate(page, 'Juniper')).toBeVisible()
  const places = () =>
    page.locator('meridian-screen :is(button, input)').evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect()
        return [x, y, width, height]
      }),
    )
  const before = await places()
  async function touch(control: Locator) {
    await control.hover()
    expect(await places()).toEqual(before)
    await page.mouse.down()
    expect(await places()).toEqual(before)
    await page.mouse.move(1, 1)
    await page.mouse.up()
    await control.focus()
    expect(await places()).toEqual(before)
  }
  await touch(key(page, 'Kick from Party', 'Rusk Adair'))
  await touch(key(page, 'Add to Party', 'Halden Roe'))
  await touch(order(page, 'Board Entity'))
  await touch(select(page, 'Juniper'))
})
