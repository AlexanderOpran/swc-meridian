import { expect, type Locator, type Page } from '@playwright/test'
import { audit, capture, compact, test } from './fixture'

const cockpit = '/native-screens.html?view=Cockpit'
const planner = '/native-screens.html?view=Travel%20Planner'

/** The original page has fields and buttons of the same name behind Meridian. */
const screen = (page: Page) => page.locator('meridian-screen')
const key = (page: Page, name: string) => screen(page).getByRole('button', { name, exact: true })
const field = (page: Page, name: string) =>
  screen(page).getByRole('spinbutton', { name, exact: true })
const list = (page: Page, name: string) => screen(page).getByRole('combobox', { name, exact: true })

/** What the original form would send. Only its own controls can change it. */
const plan = (page: Page) =>
  page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>('.cockpit_layout form')
    return form
      ? Object.fromEntries(
          [...new FormData(form)].map(([name, value]) => [
            name,
            typeof value === 'string' ? value : '',
          ]),
        )
      : {}
  })

/** Places on the page, so a scroll changes none of them. */
const boxes = (page: Page) =>
  screen(page)
    .locator(':is(button, a, input, select)')
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect()
        return [x, y + scrollY, width, height]
      }),
    )
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`Cockpit and Travel Planner stand in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(cockpit)
      await expect(page.locator('.cockpit_layout')).toBeHidden()
      const headline = screen(page).getByRole('heading', { name: 'Reaching surface of Farwater' })
      await expect(headline).toBeInViewport({ ratio: 1 })
      await expect(screen(page).getByText('in 41 Minutes 15 Seconds')).toBeInViewport({ ratio: 1 })
      await expect(screen(page).getByRole('list', { name: 'Location' })).toBeInViewport({
        ratio: 1,
      })
      await expect(screen(page).getByRole('meter', { name: 'Hull' })).toHaveAttribute(
        'aria-valuenow',
        '206',
      )
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await audit(page, 'meridian-screen')
      // On a phone the menu row of every page scrolls sideways, which `capture` takes for a cut.
      if (viewport !== compact) await capture(page, `cockpit-${theme}`)
      await page.goto(planner)
      await expect(page.locator('.cockpit_layout')).toBeHidden()
      await expect(key(page, 'Set Destination')).toBeEnabled()
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await audit(page, 'meridian-screen')
      if (viewport !== compact) await capture(page, `planner-${theme}`)
    })

test('Cockpit follows the clock of the page and does not count by itself', async ({ page }) => {
  await page.goto(cockpit)
  const time = screen(page).locator('.time')
  await expect(time).toHaveText('in 41 Minutes 15 Seconds')
  await page.locator('[data-minutes]').evaluate((node) => {
    node.textContent = '41 Minutes 14 Seconds'
  })
  await expect(time).toHaveText('in 41 Minutes 14 Seconds')
})

test('Cockpit answers in the order a player asks', async ({ page }) => {
  const order = ['scene', 'condition', 'cargo', 'arms', 'ship']
  await page.setViewportSize(compact)
  await page.goto(cockpit)
  await expect(screen(page).locator('.ship')).toBeAttached()
  const parts = await screen(page)
    .locator(order.map((name) => 'section.' + name).join(', '))
    .evaluateAll((nodes) =>
      nodes.map((node) => ({ name: node.classList[0], y: node.getBoundingClientRect().y })),
    )
  expect(parts.map(({ name }) => name)).toEqual(order)
  expect(parts.toSorted((a, b) => a.y - b.y)).toEqual(parts)
})

test('the weapons stand in columns, and Tab follows the picture', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(cockpit)
  const arms = screen(page).locator('.arms')
  await expect(arms.getByRole('heading', { level: 3 })).toHaveText([/^Light Laser/, /^Tow Beam/])
  const starts = (selector: string) =>
    arms
      .locator(selector)
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().x))
  const heads = await starts('.arms-heads > span')
  expect(heads).toHaveLength(6)
  expect(await starts('.weapon .readout')).toEqual([...heads, ...heads])
  const link = (name: string) => screen(page).getByRole('link', { name, exact: true })
  await link('No New Event').focus()
  await page.keyboard.press('Tab')
  await expect(link('#2041')).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(link('2 / 8')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(link('Weapons Summary')).toBeFocused()
})

test('Cockpit of a ship at rest claims no way and no weapons', async ({ page }) => {
  await page.goto(cockpit + '&case=docked')
  await expect(screen(page).getByRole('heading', { name: 'Kestrel Yard' })).toBeVisible()
  await expect(screen(page).getByText('Docked', { exact: true })).toBeVisible()
  await expect(screen(page).getByText('Destination')).toHaveCount(0)
  await expect(screen(page).getByText('Weapons Summary')).toHaveCount(0)
  await expect(screen(page).getByText('Commander')).toHaveCount(0)
  await expect(screen(page).locator('.gauge:is(.hurt, .grave)')).toHaveCount(3)
})

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`a ship on the ground shows its way there in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(cockpit + '&case=ground')
      await expect(
        screen(page).getByRole('heading', { name: 'Ground Travel to (10, 8)' }),
      ).toBeInViewport({ ratio: 1 })
      await expect(screen(page).locator('.time')).toHaveText('6 Minutes 30 Seconds')
      await expect(screen(page).locator('.field .course')).toHaveCount(1)
      await expect(screen(page).getByText('on the original page.')).toHaveCount(0)
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await audit(page, 'meridian-screen')
      await page.goto(planner + '&case=ground')
      await expect(screen(page).locator('.present')).toContainText(
        'Ground Travel to (10, 8) 6 Minutes 30 Seconds',
      )
      await expect(
        screen(page).getByRole('heading', { name: 'Meadow Terrain at 8, 3' }),
      ).toBeVisible()
      await expect(screen(page).locator('.field .course')).toHaveCount(1)
      expect(await overflow(page)).toBeLessThanOrEqual(0)
      await audit(page, 'meridian-screen')
    })

for (const [width, height, scenario] of [
  [1170, 605, ''],
  [1170, 900, '&case=ground'],
  [1130, 768, ''],
  [1060, 900, '&case=ground'],
  [390, 844, '&case=ground'],
] as const)
  test(`the plan keeps its lists whole at ${width} by ${height}${scenario && ' on the ground'}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.goto(planner + scenario)
    await expect(key(page, 'Set Destination')).toBeEnabled()
    const cut = await screen(page).evaluate((host) =>
      Array.from(host.shadowRoot?.querySelectorAll('.survey, .plan') ?? []).flatMap((card) => {
        const edge = card.getBoundingClientRect().right
        return Array.from(card.querySelectorAll('button, input, select, .field'))
          .filter((node) => node.getBoundingClientRect().right > edge)
          .map((node) => node.getAttribute('aria-label') ?? node.className)
      }),
    )
    expect(cut).toEqual([])
  })

for (const width of [1060, 1170, 1290, 1345, 1366])
  test(`the figures of the ship stay in their own column at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 })
    await page.goto(cockpit)
    const condition = screen(page).locator('section.condition')
    await expect(condition).toBeVisible()
    expect(
      await condition.evaluate((node) => {
        const edge = node.getBoundingClientRect().right
        return Array.from(node.querySelectorAll('.gauge'))
          .filter((gauge) => gauge.getBoundingClientRect().right > edge + 0.5)
          .map((gauge) => gauge.textContent)
      }),
    ).toEqual([])
  })

test('a square of the ground goes into the plan and moves no key', async ({ page }) => {
  await page.goto(planner + '&case=ground')
  const field = screen(page).locator('.field')
  await expect(field).toBeVisible()
  const before = await boxes(page)
  const { width, height } = (await field.boundingBox()) ?? { width: 0, height: 0 }
  const square = { x: (14.5 / 22) * width, y: (5.5 / 22) * height }
  await field.getByRole('button').click({ position: square })
  expect(await plan(page)).toMatchObject({ travelClass: '0', groundX: '14', groundY: '5' })
  expect(await boxes(page)).toEqual(before)
  await key(page, 'Set Destination').click()
  await expect(screen(page).locator('.present')).toContainText('Ground Travel to (14, 5)')
})

test('the ground takes no press while the plan leads to another surface', async ({ page }) => {
  await page.goto(planner + '&case=ground')
  await expect(screen(page).getByText('Press a square to plan the way there.')).toBeVisible()
  await field(page, 'Planet Surface X').fill('2')
  await expect(screen(page).getByText('Point at a square or press it to read it.')).toBeVisible()
  await screen(page).locator('.field').getByRole('button').click()
  expect(await plan(page)).toMatchObject({ surfX: '2', groundX: '6', groundY: '11' })
})

test('a plan goes through the original form and the game answers', async ({ page }) => {
  await page.goto(planner)
  await key(page, 'Planet Surface X 3').click()
  await field(page, 'Planet Surface Y').fill('6')
  expect(await plan(page)).toMatchObject({ travelClass: '1', surfX: '3', surfY: '6' })
  await expect(screen(page).locator('.legend')).toContainText('Plan 3, 6')
  await key(page, 'Set Destination').click()
  await expect(page.locator('#flashmsgArea')).toHaveText('Your destination is Farwater.')
  await expect(screen(page).locator('.answer')).toHaveText('Your destination is Farwater.')
  await expect(screen(page).locator('.present')).toContainText('Travelling to Farwater')
})

test('the page fills in what belongs to a name', async ({ page }) => {
  await page.goto(planner)
  await list(page, 'System').selectOption({ label: 'Ember' })
  await expect(field(page, 'System X')).toHaveValue('9')
  await expect(field(page, 'System Y')).toHaveValue('-131')
  await list(page, 'Planet / System Position').selectOption({ label: 'Ember Quay' })
  await expect(field(page, 'Planet / System Position X')).toHaveValue('5')
  await expect(screen(page).locator('.target')).toContainText('Planet Ember Quay 5, 12')
  // The map still shows the planet below the ship.
  await expect(screen(page).locator('.map-note')).toBeVisible()
  await expect(screen(page).locator('.aim')).toHaveCount(0)
  await key(page, 'View Planet').click()
  await expect(screen(page).getByRole('heading', { name: 'Planet: Ember Quay' })).toBeVisible()
  await expect(screen(page).locator('.map-note')).toHaveCount(0)
})

test('the lines follow the kind of travel', async ({ page }) => {
  await page.goto(planner)
  await expect(key(page, 'Atmosphere')).toHaveAttribute('aria-pressed', 'true')
  await key(page, 'Space').click()
  await expect(key(page, 'Space')).toHaveAttribute('aria-pressed', 'true')
  await expect(field(page, 'Planet Surface X')).toHaveCount(0)
  await key(page, 'Ground').click()
  await expect(field(page, 'Planet Surface X')).toBeVisible()
  await expect(field(page, 'Ground Position Y')).toBeVisible()
  expect(await plan(page)).toMatchObject({ travelClass: '0' })
})

test('Set Destination is lit only for a full plan', async ({ page }) => {
  await page.goto(planner)
  const set = key(page, 'Set Destination')
  await expect(set).toHaveClass('primary')
  await field(page, 'System X').fill('')
  await expect(set).toHaveClass('secondary')
  await expect(set).toHaveAccessibleDescription('System X is empty.')
  await set.click()
  await expect(screen(page).locator('.answer.warning')).toHaveText(
    'Your ship needs a system to go to.',
  )
  await field(page, 'System X').fill('501')
  await expect(set).toBeDisabled()
  await expect(set).toHaveAccessibleDescription('System X goes from -500 to 500.')
  await key(page, 'Reset').click()
  await expect(field(page, 'System X')).toHaveValue('4')
  await expect(set).toHaveClass('primary')
})

test('typing keeps its place while the clock of the page runs', async ({ page }) => {
  await page.goto(planner)
  const x = field(page, 'System X')
  await x.fill('')
  await x.press('-')
  await page.locator('[data-minutes]').evaluate((node) => {
    node.textContent = '41 Minutes 14 Seconds'
  })
  await expect(screen(page).locator('.present')).toContainText('41 Minutes 14 Seconds')
  await x.press('4')
  await x.press('2')
  await expect(x).toBeFocused()
  await expect(x).toHaveValue('-42')
  expect(await plan(page)).toMatchObject({ galX: '-42' })
})

test('a map that nobody has seen yet stays on the original page', async ({ page }) => {
  await page.goto(planner)
  await key(page, 'View System').click()
  await expect(screen(page).getByText('This map is on the original page.')).toBeVisible()
  await key(page, 'Original page').click()
  await expect(page.locator('.cockpit_layout')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'System: Lantern Reach' })).toBeVisible()
  await key(page, 'Original page').click()
  await expect(page.locator('.cockpit_layout')).toBeHidden()
})

test('no control of the planner moves under a pointer or a press', async ({ page }) => {
  await page.goto(planner)
  await expect(key(page, 'Set Destination')).toBeEnabled()
  const before = await boxes(page)
  async function touch(control: Locator) {
    await control.hover()
    expect(await boxes(page)).toEqual(before)
    await page.mouse.down()
    expect(await boxes(page)).toEqual(before)
    await page.mouse.move(1, 1)
    await page.mouse.up()
    await control.focus()
    expect(await boxes(page)).toEqual(before)
  }
  await touch(key(page, 'Set Destination'))
  await touch(key(page, 'Reset'))
  await touch(key(page, 'Ground'))
  await touch(key(page, 'View Sector'))
  await touch(key(page, 'Planet Surface X 5'))
  // Another square changes words and light, never the place of a control.
  await key(page, 'Planet Surface X 5').click()
  await expect(key(page, 'Planet Surface X 5')).toHaveAttribute('aria-pressed', 'true')
  expect(await boxes(page)).toEqual(before)
})

test('the planner works at 200% zoom', async ({ page, extension }) => {
  await page.goto(planner)
  await extension.zoom200(page)
  await expect(key(page, 'Set Destination')).toBeEnabled()
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  await key(page, 'Set Destination').scrollIntoViewIfNeeded()
  await expect(key(page, 'Set Destination')).toBeInViewport({ ratio: 1 })
})

test('an unknown Cockpit stays as it is', async ({ page }) => {
  await page.goto('/native-items.html?view=Cockpit')
  await expect(page.locator('meridian-stations, meridian-bridge').first()).toBeAttached()
  await expect(screen(page)).toHaveCount(0)
})

for (const name of ['Cockpit', 'Travel Planner'])
  test(`the page has the name that the player pressed: ${name}`, async ({ page }) => {
    await page.goto('/native-screens.html?view=' + encodeURIComponent(name))
    await expect(screen(page).getByRole('heading', { level: 1 })).toHaveText(name)
  })

test('both screens come to rest', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(cockpit)
  await expect(screen(page).getByRole('heading', { level: 1 })).toBeVisible()
  await expect
    .poll(() => screen(page).evaluate((host) => host.shadowRoot?.getAnimations().length ?? -1))
    .toBe(0)
})
