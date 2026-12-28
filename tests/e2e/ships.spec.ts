import { expect, type Locator, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

const url = '/native-screens.html?entityType=Ships'

/** Meridian's own check. The box of the original page has no name. */
const select = (page: Page, name: string) =>
  page.locator('meridian-screen').getByRole('checkbox', { name: `Select ${name}`, exact: true })
const row = (page: Page, name: string) =>
  page.locator('meridian-screen .row-open').filter({ hasText: name })
const reading = (page: Page) => page.getByRole('dialog', { name: 'Ship details' })
const preview = (page: Page) => page.getByRole('tooltip')
const dock = (page: Page) => page.getByRole('region', { name: 'Selected ships' })
const fact = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Show only' }).getByRole('button', { name: new RegExp(name) })
const view = (page: Page, name: string) =>
  page.getByRole('radio', { name, exact: true }).check({ force: true })
const list = (page: Page) => page.locator('#inventory-form')

/** Opens the action on a narrow window, where it waits behind a key of its own. */
async function act(page: Page, name: string) {
  const toggle = dock(page).getByRole('button', { name: 'Action', exact: true })
  if (await toggle.isVisible()) await toggle.click()
  await dock(page)
    .getByRole('combobox', { name: /^Action for/ })
    .selectOption({ label: name })
}

/** Every state of the original page that a press could change. */
const original = (page: Page) =>
  page.evaluate(() => ({
    checked: [...document.querySelectorAll<HTMLInputElement>('.id-selector:checked')].map(
      (box) => box.closest('tr')?.dataset.name,
    ),
    answer: document.querySelector('#flashmsgArea')?.textContent?.trim() ?? '',
    refusal: document.querySelector('#inventory_action_errors')?.textContent?.trim() ?? '',
    action: document.querySelector<HTMLSelectElement>('#eActionType')?.selectedOptions[0]?.text,
  }))

const places = (parts: Locator) =>
  parts.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect()
      return [x, y, width, height]
    }),
  )

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`Ships shows, reads and hands over ships in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(url)
      await expect(list(page)).toBeHidden()
      await expect(page.getByRole('table', { name: 'Ships by place' })).toBeVisible()
      await audit(page, 'meridian-screen')

      await row(page, 'Patient Heron').click()
      await expect(reading(page)).toContainText('Shields down')
      await expect(row(page, 'Patient Heron')).toBeInViewport({ ratio: 1 })
      const [panel, ship] = await Promise.all([
        reading(page).boundingBox(),
        row(page, 'Patient Heron').boundingBox(),
      ])
      if (!panel || !ship) throw new Error('The reading or its row is missing')
      expect(panel.y >= ship.y + ship.height || panel.y + panel.height <= ship.y).toBe(true)
      await audit(page, 'meridian-screen')
      await page.keyboard.press('Escape')
      await expect(reading(page)).toHaveCount(0)

      await select(page, 'Long Tide').check()
      await fact(page, 'Damaged').click()
      await expect(page.getByText('3 of 9 shown')).toBeVisible()
      await expect(dock(page).getByText('1 out of view')).toBeVisible()
      await act(page, 'Assign / Unassign')
      await expect(dock(page).getByText(/^Enter the character or faction/)).toBeVisible()
      await audit(page, 'meridian-screen')
      await dock(page).getByRole('textbox', { name: 'Name' }).fill('Tovi Arden')
      await dock(page).getByRole('checkbox', { name: 'Pilot' }).check()
      await dock(page)
        .getByRole('button', { name: /^Process/ })
        .click()
      await expect(page.getByText('1 updated.').last()).toBeVisible()
      expect(await original(page)).toMatchObject({ answer: '1 updated.', refusal: '' })
      await page.getByRole('button', { name: 'Show all', exact: true }).first().click()
      await expect(
        page.locator('meridian-screen [data-row]').filter({ hasText: 'Long Tide' }),
      ).toContainText('Tovi Arden')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    })

for (const viewport of [{ width: 1366, height: 768 }, { width: 900, height: 768 }, compact])
  test(`the only ship is told in full at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto(url + '&case=one')
    const card = page.getByRole('article', { name: 'Morning Tern' })
    await expect(card).toBeVisible()
    await expect(page.getByRole('searchbox')).toHaveCount(0)
    const told = [
      'Courier',
      'Mail run, back before the tide',
      'Ember Quay',
      '12, 7',
      'Ilen Marsh',
      'Open To Crewlist',
    ]
    await Promise.all(
      told.map((words) => expect(card.getByText(words, { exact: true }).first()).toBeVisible()),
    )
    await expect(card.getByRole('link', { name: 'Ember Quay' })).toHaveAttribute('target', '_blank')
    await expect(card.locator('.gauge-words')).toHaveText(['220 of 220', '140 of 140', '90 of 90'])
    const steps = card.locator('.card-foot .step')
    await expect(steps).toHaveText(['Set Destination', 'Show Stats', 'Infantry Garrison'])
    // What is it, how is it, where is it, what can I do.
    expect(await inOrder(card.locator('.card-lead, .condition, .where, .card-foot'), 'y')).toBe(
      true,
    )
    // No figure is cut, and nothing hangs over the card.
    expect(
      await card
        .locator('.gauge-words, h2, dd')
        .evaluateAll((nodes) => nodes.every((node) => node.scrollWidth <= node.clientWidth + 1)),
    ).toBe(true)
    await audit(page, 'meridian-screen')
    const controls = card.locator('a, button, label')
    const still = await places(controls)
    await select(page, 'Morning Tern').check()
    expect(await original(page)).toMatchObject({ checked: ['Morning Tern'] })
    await expect(dock(page)).toBeVisible()
    expect(await places(controls)).toEqual(still)
  })

test('a few ships stand side by side and none shows no list', async ({ page }) => {
  await page.goto(url + '&case=few')
  await expect(page.locator('meridian-screen').getByRole('article')).toHaveCount(3)
  await page.goto(url + '&case=empty')
  await expect(page.locator('meridian-screen').getByText('You do not own any ships.')).toBeVisible()
  await expect(page.locator('meridian-screen').getByRole('table')).toHaveCount(0)
  await audit(page, 'meridian-screen')
})

/** Whether these stand one after the other for the eye, by rows or by columns. */
const inOrder = (parts: Locator, along: 'x' | 'y') =>
  parts.evaluateAll((nodes, axis) => {
    const starts = nodes.map((node) => node.getBoundingClientRect()[axis])
    return starts.every((start, index) => index === 0 || start >= (starts[index - 1] ?? 0))
  }, along)

test('Ships tells every ship in one order: condition, place, people, next step', async ({
  page,
}) => {
  await page.goto(url)
  const heads = page.locator('meridian-screen .head:visible')
  await expect(heads).toHaveText(['Ship', 'Condition', 'Position', 'Pilot', 'Commander', 'Course'])
  expect(await inOrder(heads, 'x')).toBe(true)
  const cells = page.locator('meridian-screen [data-row]').first().locator('.cell:visible')
  expect(await inOrder(cells, 'x')).toBe(true)
  await view(page, 'Location')
  await expect(heads).toHaveText(['Ship', 'Condition', 'Position', 'System', 'Sector', 'Next step'])

  await row(page, 'Patient Heron').click()
  const parts = reading(page).locator('.reading-lead, .condition, .where, .people, .reading-steps')
  await expect(parts).toHaveCount(5)
  await expect(parts.nth(1)).toContainText('Hull damaged')
  await expect(parts.nth(2)).toContainText('Ember Quay')
  expect(await inOrder(parts, 'y')).toBe(true)
  await page.keyboard.press('Escape')

  // The toolbar goes from the whole to the part: how many, search, what narrows, the view, the set.
  const tools = page
    .locator('meridian-screen')
    .locator('.count, .find, .fact, .group, .views, .take-all')
  await expect(tools).toHaveCount(7)
  expect(await inOrder(tools, 'x')).toBe(true)

  // The dock says how many and which, each with its way out, then the way out for all of them, then
  // what happens to them.
  await select(page, 'Long Tide').check()
  const keys = dock(page).locator(
    '.picked-count, .token, .drop, .picked-none, .deed-choice, .deed-run',
  )
  await expect(keys).toHaveCount(6)
  await expect(keys.last()).toHaveText(/^Process/)
  await expect(keys.last()).toBeDisabled()
  expect(await inOrder(keys, 'x')).toBe(true)
  const still = await places(keys)
  await act(page, 'Rename')
  expect(await inOrder(dock(page).locator('.deed-note, .deed-run'), 'y')).toBe(true)
  await expect(keys.last()).toBeEnabled()
  expect(await places(keys)).toEqual(still)
  await page.keyboard.press('Escape')

  // On a phone the condition stands right under the name, and the rest follows beside it.
  await page.setViewportSize(compact)
  await view(page, 'Overview')
  const ship = page.locator('meridian-screen [data-row]').first()
  const boxes = await Promise.all([
    ship.locator('.row-name').boundingBox(),
    ship.locator('.cell.first').boundingBox(),
    ship.locator('.cell.second').boundingBox(),
    ship.locator('.cell.third').boundingBox(),
  ])
  const [name, condition, position, pilot] = boxes.map((box) => box ?? { x: 0, y: 0 })
  expect(condition?.x).toBeCloseTo(name?.x ?? -1, 0)
  expect(condition?.y).toBeGreaterThan(name?.y ?? 0)
  expect(position?.x).toBeGreaterThan(condition?.x ?? 0)
  expect(pilot?.y).toBeGreaterThan(position?.y ?? 0)
})

test('Ships stand by place or in the order of the game', async ({ page }) => {
  await page.goto(url)
  const names = page.locator('meridian-screen .row-name')
  await expect(names.nth(2)).toContainText('Second Breakfast')
  const key = page.getByRole('button', { name: 'By place' })
  await expect(key).toHaveAttribute('aria-pressed', 'true')
  const still = await key.boundingBox()
  await key.click()
  await expect(key).toHaveAttribute('aria-pressed', 'false')
  expect(await key.boundingBox()).toEqual(still)
  await expect(names.nth(2)).toContainText('Long Tide')
  await expect(page.locator('meridian-screen [data-row]').nth(2)).toContainText('Kestrel Yard')
})

for (const width of [1024, 1366, 1920])
  test(`Ships says everything that is wrong in full at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 })
    await page.goto(url + '&case=dense')
    const faults = page.locator('meridian-screen .fault:visible')
    await expect(faults.filter({ hasText: 'Hull damaged' }).first()).toBeVisible()
    await expect(faults.filter({ hasText: 'Shields down' }).first()).toBeVisible()
    await expect(faults.filter({ hasText: 'No ionic power' }).first()).toBeVisible()
    // Each word ends inside its own cell and inside its own row.
    const cut = await faults.evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const words = document.createRange()
          words.selectNodeContents(node)
          const text = words.getBoundingClientRect()
          const cell = node.closest('.cell')?.getBoundingClientRect()
          const line = node.closest('[data-row]')?.getBoundingClientRect()
          return (
            node.scrollWidth > node.clientWidth ||
            !cell ||
            !line ||
            text.right > cell.right + 0.5 ||
            text.bottom > line.bottom + 0.5 ||
            text.top < line.top - 0.5
          )
        })
        .map((node) => node.textContent),
    )
    expect(cut).toEqual([])
  })

for (const width of [390, 1024, 1366, 1920])
  test(`Ships never cuts a figure of its values at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 })
    await page.goto(url)
    await view(page, 'Condition')
    const figures = page.locator('meridian-screen [data-row] .gauge-words:visible')
    await expect(figures.first()).toBeVisible()
    const cut = await figures.evaluateAll((nodes) =>
      nodes.filter((node) => node.scrollWidth > node.clientWidth).map((node) => node.textContent),
    )
    expect(cut).toEqual([])
  })

test('Ships narrows, says so and shows all again', async ({ page }) => {
  await page.goto(url)
  const all = page.getByRole('button', { name: 'Select all', exact: true })
  await expect(all).toBeEnabled()
  await expect(fact(page, 'Damaged')).toHaveAttribute('aria-pressed', 'false')
  await fact(page, 'Damaged').click()
  await expect(fact(page, 'Damaged')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('status').filter({ hasText: '3 of 9 shown' })).toBeVisible()
  // The game would also take what the filter hides.
  await expect(all).toBeDisabled()
  await page.getByRole('button', { name: 'Show all', exact: true }).click()
  await expect(page.getByRole('searchbox', { name: 'Find a ship' })).toBeFocused()
  await expect(page.locator('meridian-screen [data-row]')).toHaveCount(9)
  await all.click()
  await expect(dock(page)).toContainText('9 selected')
  expect((await original(page)).checked).toHaveLength(9)
  await expect(all).toBeDisabled()
  await dock(page).getByRole('button', { name: 'Clear selection' }).click()
  await expect(dock(page)).toHaveCount(0)
  expect((await original(page)).checked).toEqual([])
})

test('a long list says how far a selection reaches and where it goes on', async ({ page }) => {
  await page.goto(url + '&case=dense')
  const screen = page.locator('meridian-screen')
  await expect(screen.getByText('on this page', { exact: true })).toBeVisible()
  await expect(screen.getByRole('link', { name: '101 – 137' })).toHaveCount(1)
  const pick = screen.getByRole('combobox', { name: 'Select', exact: true })
  await pick.selectOption({ label: 'Convoy' })
  await expect(dock(page)).toContainText('2 selected')
  await pick.selectOption({ label: 'All Ships' })
  await expect(dock(page)).toContainText('All 100 entities on this page are selected.')
  await dock(page).getByRole('button', { name: 'Select all 137 in this inventory.' }).click()
  await expect(dock(page)).toContainText('137 entities are selected.')
  await dock(page).getByRole('button', { name: 'Clear selection.', exact: true }).click()
  await expect(dock(page)).toHaveCount(0)
  expect((await original(page)).checked).toEqual([])
})

test('Ships lets go of one ship at a time, and the focus stays with the set', async ({ page }) => {
  await page.goto(url)
  const checked = async () => new Set((await original(page)).checked)
  await select(page, 'Long Tide').check()
  await select(page, 'Stubborn Anchor').check()
  await select(page, 'Patient Heron').check()
  await dock(page).getByRole('button', { name: 'Deselect Stubborn Anchor', exact: true }).click()
  expect(await checked()).toEqual(new Set(['Long Tide', 'Patient Heron']))
  await expect(select(page, 'Stubborn Anchor')).not.toBeChecked()
  // The next way out is under the keyboard. After the last one it is the row again.
  await expect(dock(page).locator('.drop:focus')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(dock(page).locator('.drop:focus')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(dock(page)).toHaveCount(0)
  expect(await checked()).toEqual(new Set())
  await expect(page.locator('meridian-screen .row-check input:focus')).toHaveCount(1)
})

test('Ships repeats a refusal and leaves the question of the game to its page', async ({
  page,
}) => {
  await page.goto(url)
  await select(page, 'Long Tide').check()
  await act(page, 'Rename')
  const process = dock(page).getByRole('button', { name: /^Process/ })
  const name = dock(page).getByRole('textbox', { name: 'New Name' })
  await name.press('Enter')
  expect(await original(page)).toMatchObject({ answer: '', refusal: '' })
  await process.click()
  await expect(page.locator('meridian-screen .answer')).toContainText('You must enter a name.')
  await name.fill('Slow Tide')
  await process.click()
  await expect(row(page, 'Slow Tide')).toBeVisible()
  expect(await original(page)).toMatchObject({ checked: ['Slow Tide'], refusal: '' })

  await act(page, 'Makeover')
  await expect(dock(page)).toContainText('Finish it on the original page.')
  await expect(process).toBeDisabled()
  await page.getByRole('button', { name: 'Original page' }).click()
  // The set and the action are still there, right where the player left them.
  await expect(list(page)).toBeVisible()
  expect(await original(page)).toMatchObject({ checked: ['Slow Tide'], action: 'Makeover' })
  await expect(page.locator('#autocomplete_ap2')).toBeVisible()
})

test('the tools of the page open over Ships, and its filter shows', async ({ page }) => {
  await page.goto(url)
  await page.locator('meridian-screen').getByRole('button', { name: 'Tools' }).click()
  await page.locator('meridian-screen').getByRole('button', { name: 'Filter', exact: true }).click()
  const panel = page.locator('#divFilter')
  await expect(panel).toBeVisible()
  await panel.getByRole('textbox', { name: 'Name' }).fill('e')
  await panel.locator('#filter-submit').click()
  await expect(panel).toBeHidden()
  await expect(page.locator('meridian-screen').getByText('Filter: Name contains e')).toBeVisible()
})

test('Ships works from the keyboard and steps back one thing at a time', async ({ page }) => {
  await page.goto(url)
  await row(page, 'Long Tide').focus()
  await page.keyboard.press('ArrowDown')
  await expect(row(page, 'Stubborn Anchor')).toBeFocused()
  await expect(preview(page)).toContainText('Hull damaged')
  const before = await preview(page).boundingBox()
  await page.keyboard.press('Enter')
  await expect(reading(page)).toBeVisible()
  expect(await reading(page).boundingBox()).toEqual(before)
  await page.keyboard.press('Escape')
  await expect(reading(page)).toHaveCount(0)
  await expect(row(page, 'Stubborn Anchor')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(select(page, 'Stubborn Anchor')).toBeFocused()
  await page.keyboard.press('Space')
  expect(await original(page)).toMatchObject({ checked: ['Stubborn Anchor'] })
  await page.keyboard.press('4')
  await expect(page.getByRole('radio', { name: 'Crew' })).toBeChecked()
  await expect(select(page, 'Stubborn Anchor')).toBeFocused()
  await page.keyboard.press('End')
  await expect(select(page, 'Kindly Weather')).toBeFocused()

  await page.getByRole('searchbox', { name: 'Find a ship' }).fill('no such ship')
  await expect(page.getByText('No ship matches “no such ship”.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('in 4 places')).toBeVisible()
})

test('the original Ships page is one press away and an unknown one stays as it is', async ({
  page,
}) => {
  await page.goto(url)
  await view(page, 'Condition')
  const toggle = page.getByRole('button', { name: 'Original page' })
  await toggle.click()
  await expect(list(page)).toBeVisible()
  await expect(page.getByRole('table', { name: 'Ships by place' })).toHaveCount(0)
  await toggle.click()
  await expect(list(page)).toBeHidden()
  await expect(page.getByRole('radio', { name: 'Condition' })).toBeChecked()
  await page.goto('/native-items.html?entityType=Ships')
  await expect(page.locator('meridian-stations, meridian-bridge').first()).toBeAttached()
  await expect(page.locator('meridian-screen')).toHaveCount(0)
})

test('Ships keeps every row and control in place', async ({ page }) => {
  await page.goto(url)
  const rows = page.locator('meridian-screen [data-row]')
  const controls = page.locator('meridian-screen :is(button, a, input):visible')
  await expect(rows).toHaveCount(9)
  const [stillRows, still] = await Promise.all([places(rows), places(controls)])

  async function show(name: string) {
    await view(page, name)
    expect(await places(rows)).toEqual(stillRows)
  }
  await show('Condition')
  await show('Location')
  await show('Crew')
  await show('Overview')

  async function touch(control: Locator) {
    await control.hover()
    expect(await places(controls)).toEqual(still)
    await page.mouse.down()
    expect(await places(controls)).toEqual(still)
    await page.mouse.move(1, 1)
    await page.mouse.up()
  }
  await touch(fact(page, 'Damaged'))
  await touch(page.getByRole('link', { name: 'Set Destination for Morning Tern' }))

  // The reading lies over the board and moves nothing in it.
  await row(page, 'Morning Tern').hover()
  await expect(preview(page)).toBeVisible()
  expect(await places(rows)).toEqual(stillRows)
  await row(page, 'Morning Tern').click()
  await expect(reading(page)).toBeVisible()
  expect(await places(rows)).toEqual(stillRows)
})
