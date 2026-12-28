import { expect, type Locator, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

const url = '/native-screens.html?view=Room%20Travel'

const screen = (page: Page) => page.locator('meridian-screen')
/** The player's room according to the original page. */
const original = (page: Page) =>
  page.locator('.room_map_container_entity strong').evaluate((node) => node.textContent?.trim())
const plan = (page: Page) => page.getByRole('group', { name: 'Plan of the rooms' })
const room = (page: Page, name: string | RegExp) => plan(page).getByRole('button', { name })
const heading = (page: Page, name: string) =>
  screen(page).getByRole('heading', { name, exact: true, level: 2 })
const aboard = (page: Page) => page.getByRole('region', { name: 'Visible on this entity' })

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`one press walks to a room in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(url)
      await expect(page.locator('.cockpit_layout')).toBeHidden()
      await expect(
        screen(page).getByRole('heading', { name: 'Room Travel', level: 1 }),
      ).toBeVisible()
      await expect(heading(page, 'Cockpit')).toBeVisible()
      await expect(room(page, 'Cockpit, you are here')).toHaveAttribute('aria-current', 'location')
      await audit(page, 'meridian-screen')
      await room(page, 'Unnamed room, east').click()
      await expect(heading(page, 'Corridor')).toBeVisible()
      expect(await original(page)).toBe('Corridor')
      await expect(page.getByRole('status').filter({ hasText: 'now in Corridor' })).toHaveCount(1)
      await expect(room(page, 'Cockpit, west')).toBeVisible()
      await audit(page, 'meridian-screen')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    })

test('the plan leads, then the room, then who is in it, then who is aboard', async ({ page }) => {
  await page.goto(url)
  await expect(screen(page).getByRole('heading', { level: 2 })).toHaveText([
    /Quiet Ember/,
    'Cockpit',
    'Visible in this room',
    'Visible on this entity',
  ])
  await expect(aboard(page).getByRole('listitem')).toHaveCount(4)
  // The worn gear belongs to the Equipment screen.
  await expect(screen(page)).not.toContainText('Armour')
})

test('the compass and the names walk as well, one press at a time', async ({ page }) => {
  await page.goto(url)
  const compass = page.getByRole('group', { name: 'Next door' })
  await expect(compass.getByRole('button', { name: 'North, no door' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await compass.getByRole('button', { name: 'North, no door' }).click({ force: true })
  expect(await original(page)).toBe('Cockpit')
  // A double click must take only one step.
  await compass.getByRole('button', { name: 'East' }).dblclick()
  await expect(heading(page, 'Corridor')).toBeVisible()
  await page
    .getByRole('group', { name: 'Move to room' })
    .getByRole('button', { name: /^Infantry Bay/ })
    .click()
  await expect(heading(page, 'Infantry bay')).toBeVisible()
  expect(await original(page)).toBe('Infantry bay')
})

test('the arrow keys move over the plan and only a press walks', async ({ page }) => {
  await page.goto(url)
  await room(page, 'Cockpit, you are here').focus()
  await page.keyboard.press('ArrowRight')
  await expect(room(page, 'Unnamed room, east')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(room(page, 'Entrance/Exit, 2 doorways')).toBeFocused()
  // Focus alone already shows the route.
  await expect(screen(page).locator('.door.way')).toHaveCount(2)
  expect(await original(page)).toBe('Cockpit')
  await page.keyboard.press('Enter')
  await expect(heading(page, 'Entrance')).toBeVisible()
  await expect(room(page, 'Entrance, you are here')).toBeFocused()
})

test('people carry their marks and keys, and Kick Passenger comes last', async ({ page }) => {
  await page.goto(url)
  const rusk = aboard(page).getByRole('listitem').filter({ hasText: 'Rusk Adair' })
  await expect(rusk).toContainText('Human Rifleman')
  await expect(rusk.getByRole('meter')).toHaveAttribute('aria-valuetext', '80 / 80')
  await expect(rusk.locator('.sight-actions .key')).toHaveText([/^Talk/, /^Kick Passenger/])
  await rusk.getByRole('button', { name: 'Friend' }).click()
  await audit(page, 'meridian-screen')
  await rusk.getByRole('button', { name: 'Neutral: Tan' }).click()
  await expect(rusk.locator('.mark-key')).toHaveText('Neutral: Tan')
  await rusk.getByRole('button', { name: /^Kick Passenger/ }).click()
  await expect(rusk).toHaveCount(0)
  await expect(page.locator('#flashmsgArea')).toContainText('Rusk Adair has left your ship.')
})

test('a large station shows its shut door, and a search stays in its room', async ({ page }) => {
  await page.goto(url + '&case=dense')
  await expect(screen(page).locator('.door.shut')).toHaveCount(1)
  const search = page.getByRole('searchbox', {
    name: 'Find someone or something: Visible in this room',
  })
  await search.fill('zzz')
  const near = page.getByRole('region', { name: 'Visible in this room' })
  await expect(near).toContainText('Nobody here matches.')
  await search.fill('juniper')
  await expect(near.getByRole('listitem')).toHaveCount(1)
  await search.fill('')
  await near.getByRole('button', { name: 'Show all 22' }).click()
  await expect(near.getByRole('listitem')).toHaveCount(22)
  await room(page, /^Entrance/).click()
  await expect(heading(page, 'Entrance')).toBeVisible()
  await expect(search).toHaveCount(0)
})

test('nobody around is no claim, and a craft underway says so', async ({ page }) => {
  await page.goto(url + '&case=empty')
  await expect(heading(page, 'Cockpit')).toBeVisible()
  await expect(screen(page)).not.toContainText('Visible')
  await page.goto(url + '&case=underway')
  await expect(screen(page)).toContainText('In hyperspace to Aster Vale')
})

test('the original page is one press away and an unknown one stays as it is', async ({ page }) => {
  await page.goto(url)
  const toggle = page.getByRole('button', { name: 'Original page' })
  await toggle.click()
  await expect(page.locator('.cockpit_layout')).toBeVisible()
  await expect(plan(page)).toHaveCount(0)
  await toggle.click()
  await expect(page.locator('.cockpit_layout')).toBeHidden()
  await page.goto('/native-items.html?view=Room%20Travel')
  await expect(page.locator('meridian-stations, meridian-bridge').first()).toBeAttached()
  await expect(screen(page)).toHaveCount(0)
})

test('the arrows stay in reach in a low window', async ({ page }) => {
  await page.setViewportSize({ width: 1170, height: 605 })
  await page.goto(url)
  const east = page.getByRole('group', { name: 'Next door' }).getByRole('button', { name: 'East' })
  await expect(east).toBeInViewport({ ratio: 1 })
  await east.focus()
  await expect(screen(page).locator('.plan-line')).toContainText('Next door, east')
})

test('Room Travel controls stay in place in every state', async ({ page }) => {
  // Tall enough for the whole plan, because its sticky foot would move with the scrolling.
  await page.setViewportSize({ width: 1366, height: 1000 })
  await page.goto(url)
  await expect(room(page, 'Unnamed room, east')).toBeVisible()
  const places = () =>
    page.locator('meridian-screen :is(button, a, h2, .plan-foot)').evaluateAll((nodes) =>
      // Keys of a closed menu have no box. Adding the scroll offset would make them seem to move.
      nodes.flatMap((node) => {
        const { x, y, width, height } = node.getBoundingClientRect()
        return width ? [[x + scrollX, y + scrollY, width, height]] : []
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
  await touch(room(page, 'Infantry Bay, 2 doorways'))
  await touch(page.getByRole('group', { name: 'Next door' }).getByRole('button', { name: 'East' }))
  await touch(page.getByRole('button', { name: /^Entrance\/Exit/ }).last())
  await touch(
    aboard(page)
      .getByRole('button', { name: /^Kick Passenger/ })
      .first(),
  )
})
