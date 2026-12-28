import { expect, type Locator, type Page } from '@playwright/test'
import { audit, compact, select, test, viewports } from './fixture'

const targeting = '/native-screens.html?view=Weapons%20Targeting'
const overview = '/native-screens.html?view=Weapons%20Overview'
const layout = (page: Page) => page.locator('.cockpit_layout')
const screen = (page: Page) => page.locator('meridian-screen')
const cards = (page: Page) => screen(page).locator('.target')
const card = (page: Page, name: string) =>
  cards(page).filter({ has: page.getByRole('heading', { name, exact: true }) })
const attack = (page: Page, name: string) =>
  card(page, name).getByRole('button', { name: `Attack ${name}`, exact: true })
const bar = (page: Page) => page.getByRole('region', { name: 'Selected targets' })
const key = (page: Page, name: string) => screen(page).getByRole('button', { name, exact: true })
const preview = (page: Page) => page.getByRole('dialog', { name: 'Ground Attack' })
const fighter = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

/** The state of the original page's two tables. */
const original = (page: Page) =>
  page.evaluate(() => {
    const names = (selector: string) =>
      Array.from(document.querySelectorAll(selector), (name) => name.textContent)
    return {
      chosen: names('#selected-target-table strong'),
      checked: Array.from(
        document.querySelectorAll('.target-group-checkbox:checked'),
        (box) => box.closest('tr')?.querySelector('strong')?.textContent,
      ),
      left: names('#target-table strong').length,
      friendlies: document.querySelector<HTMLInputElement>('#show-friendlies-toggle')?.checked,
    }
  })

/** Records every click and submit that reaches the original controls. */
const count = (page: Page) =>
  page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { seen })
    for (const kind of ['click', 'submit'])
      document.addEventListener(
        kind,
        ({ target, type }) => {
          if (target instanceof HTMLFormElement)
            seen.push(`${type} ${target.id || target.className}`)
          else if (target instanceof HTMLInputElement)
            seen.push(`${type} ${target.id || target.value}`)
        },
        true,
      )
  })
const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: string[] }).seen.splice(0))

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of viewports)
    test(`Weapons locks on and attacks in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(targeting)
      await expect(layout(page)).toBeHidden()
      await expect(cards(page)).toHaveCount(5)
      await expect(card(page, 'Alpha Marsh Ox')).toContainText(/HP of both\s*2,579 \/ 2,640/)
      await audit(page, 'meridian-screen')
      await select(page, 'Alpha Marsh Ox').click()
      await select(page, 'Dagan Roe').click()
      await expect(bar(page)).toContainText(/2\s*targets/)
      await expect(bar(page)).toContainText('2 selected, 13 slots.')
      expect(await original(page)).toMatchObject({ chosen: ['Alpha Marsh Ox', 'Dagan Roe'] })
      await audit(page, 'meridian-screen')
      expect(await fits(page)).toBeLessThanOrEqual(0)
      await key(page, 'Attack Selected').click()
      await expect(preview(page)).toContainText('Preview of an attack on Alpha Marsh Ox, Dagan Roe')
      await page.goto(overview)
      await expect(fighter(page, 'NPC 1')).toContainText('Ready')
      await audit(page, 'meridian-screen')
      expect(await fits(page)).toBeLessThanOrEqual(0)
    })

test('one press on a target presses one original control once', async ({ page }) => {
  await page.goto(targeting)
  await expect(cards(page)).toHaveCount(5)
  await count(page)
  await select(page, 'Dagan Roe').click()
  expect(await seen(page)).toEqual(['click 10:70412'])
  // The picture is a label of the same checkbox.
  await card(page, 'Old Nettle').locator('.scope').click()
  expect(await seen(page)).toEqual(['click 11:70413'])
  await attack(page, 'Bram Tessel').click()
  await expect(preview(page)).toContainText('Preview of an attack on Bram Tessel')
  expect(await seen(page)).toEqual(['click Attack', 'submit single-attack-form'])
  await preview(page).getByRole('button', { name: 'Close' }).click()
  await key(page, 'Attack Selected').click()
  await expect(preview(page)).toContainText('Preview of an attack on Dagan Roe, Old Nettle')
  expect(await seen(page)).toEqual(['click group-attack-submit', 'submit group-attack-form'])
  await preview(page).getByRole('button', { name: 'Close' }).click()
  await key(page, 'Clear').click()
  expect(await seen(page)).toEqual(['click group-attack-clear'])
  await expect(bar(page)).toHaveCount(0)
  expect(await original(page)).toMatchObject({ chosen: [], checked: [], left: 7 })
  await expect(select(page, 'Dagan Roe')).toBeFocused()
})

test('targets are chosen on both sides and keep their places', async ({ page }) => {
  await page.goto(targeting)
  const names = () => cards(page).getByRole('heading').allTextContents()
  await expect(cards(page)).toHaveCount(5)
  const before = await names()
  await select(page, 'Old Nettle').click()
  expect(await names()).toEqual(before)
  await expect(card(page, 'Old Nettle')).toHaveClass(/locked/)
  await bar(page).getByRole('button', { name: 'Release Old Nettle' }).click()
  await expect(select(page, 'Old Nettle')).not.toBeChecked()
  await expect(select(page, 'Old Nettle')).toBeFocused()
  // A check on the original page must show up here.
  const toggle = page.getByRole('button', { name: 'Original page' })
  await toggle.click()
  await page.getByRole('checkbox', { name: 'Warden 7' }).check()
  await expect(layout(page)).toBeVisible()
  await toggle.click()
  await expect(layout(page)).toBeHidden()
  await expect(select(page, 'Warden 7')).toBeChecked()
  await expect(bar(page)).toContainText('Warden 7')
  expect(await names()).toEqual(before)
})

test('Attack is the main key of a single target until it is chosen', async ({ page }) => {
  await page.goto(targeting + '&case=single')
  await expect(attack(page, 'Alpha Marsh Ox')).toHaveClass(/primary/)
  await select(page, 'Alpha Marsh Ox').click()
  await expect(key(page, 'Attack Selected')).toHaveClass(/primary/)
  await expect(attack(page, 'Alpha Marsh Ox')).not.toHaveClass(/primary/)
  await page.goto(targeting)
  await expect(cards(page)).toHaveCount(5)
  await expect(cards(page).locator('.primary')).toHaveCount(0)
})

test('a wounded member stands out from the group', async ({ page }) => {
  await page.goto(targeting)
  const squad = page.getByRole('list', { name: 'Members of Old Nettle' })
  await expect(squad.getByRole('meter')).toHaveCount(3)
  const wounded = squad.getByRole('meter').nth(2)
  await expect(wounded).toHaveAttribute('aria-valuetext', '64 / 240')
  await expect(wounded).toHaveClass(/hurt/)
  await expect(squad.getByRole('meter').first()).not.toHaveClass(/hurt|grave/)
  await expect(card(page, 'Dagan Roe').getByRole('meter')).toHaveClass(/grave/)
  // An empty shield doesn't count as damage.
  await expect(card(page, 'Warden 7').getByRole('meter', { name: /Shield/ })).not.toHaveClass(
    /hurt|grave/,
  )
  await key(page, 'Weakest').click()
  await expect(cards(page).first()).toContainText('Dagan Roe')
  await key(page, 'Nearest').click()
  await expect(cards(page).nth(1)).toContainText('Bram Tessel')
})

test('friendlies come with a press and an attack on one is marked', async ({ page }) => {
  await page.goto(targeting)
  await expect(screen(page)).toContainText('2 hidden')
  await expect(card(page, 'Teo Lindqvist')).toHaveCount(0)
  await key(page, 'Show friendlies').click()
  await expect(key(page, 'Show friendlies')).toHaveAttribute('aria-pressed', 'true')
  expect((await original(page)).friendlies).toBe(true)
  await expect(cards(page)).toHaveCount(7)
  await expect(attack(page, 'Teo Lindqvist')).toHaveClass(/alarm/)
  await expect(attack(page, 'Dagan Roe')).not.toHaveClass(/alarm/)
  await select(page, 'Dagan Roe').click()
  await expect(key(page, 'Attack Selected')).toHaveClass(/primary/)
  await select(page, 'Teo Lindqvist').click()
  await expect(bar(page)).toContainText('Teo Lindqvist is a friend')
  await expect(key(page, 'Attack Selected')).toHaveClass(/alarm/)
  // The chosen friend would still be attacked, so it stays visible.
  await key(page, 'Show friendlies').click()
  await expect(cards(page)).toHaveCount(6)
  await expect(bar(page)).toContainText(/2\s*targets/)
})

test('a search leaves nobody out of the count', async ({ page }) => {
  await page.goto(targeting + '&case=dense')
  await expect(cards(page)).toHaveCount(16)
  await select(page, 'Dagan Roe').click()
  const search = screen(page).getByRole('searchbox', { name: 'Find a target' })
  await search.fill('marsh hostile')
  await expect(cards(page)).toHaveCount(1)
  await expect(screen(page).getByRole('heading', { name: '1 of 16 targets' })).toBeVisible()
  await expect(bar(page).locator('.out')).toContainText('Dagan Roe')
  await expect(page.getByRole('list', { name: 'Members of Alpha Marsh Ox' })).toContainText(
    '116 / 1,320',
  )
  // The token clears the search and leads to its card.
  await bar(page)
    .getByRole('button', { name: /^Dagan Roe/ })
    .click()
  await expect(select(page, 'Dagan Roe')).toBeFocused()
  await expect(cards(page)).toHaveCount(16)
  await search.fill('nobody at all')
  await page.keyboard.press('Escape')
  await expect(cards(page)).toHaveCount(16)
})

test('targets are walked and chosen from the keyboard', async ({ page }) => {
  await page.goto(targeting)
  await select(page, 'Alpha Marsh Ox').focus()
  await page.keyboard.press('ArrowRight')
  await expect(select(page, 'Dagan Roe')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(select(page, 'Dagan Roe')).toBeChecked()
  await page.keyboard.press('ArrowDown')
  await expect(select(page, 'Warden 7')).toBeFocused()
  await attack(page, 'Warden 7').focus()
  await page.keyboard.press('ArrowUp')
  await expect(attack(page, 'Dagan Roe')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(preview(page)).toContainText('Preview of an attack on Dagan Roe')
})

test('an empty list and an unarmed squad say so', async ({ page }) => {
  await page.goto(targeting + '&case=empty')
  await expect(screen(page)).toContainText('There are no targets near you.')
  await expect(cards(page)).toHaveCount(0)
  await audit(page, 'meridian-screen')
  await page.goto(overview + '&case=unarmed')
  await expect(fighter(page, 'You')).toContainText('No weapon is listed here.')
  await expect(screen(page).locator('.readout')).toHaveCount(0)
  await audit(page, 'meridian-screen')
})

test('weapons are told in the figures of the page and stand in columns', async ({ page }) => {
  await page.goto(overview)
  await expect(fighter(page, 'You')).toContainText('In Fire Delay')
  const lance = fighter(page, 'NPC 1').getByRole('listitem').filter({ hasText: 'Survey lance' })
  const words = await lance.locator('.readout').allInnerTexts()
  expect(words.map((text) => text.split(/\s+/).at(-1))).toEqual(['16', '9–14', '9', '2', '2', '3'])
  const edges = await screen(page)
    .locator('.weapon')
    .evaluateAll((weapons) =>
      weapons.map((weapon) =>
        Array.from(weapon.querySelectorAll('.readout-bar'), (one) => {
          const { left, right } = one.getBoundingClientRect()
          return [left, right]
        }),
      ),
    )
  expect(edges).toHaveLength(5)
  for (const edge of edges) expect(edge).toEqual(edges[0])
  await expect(
    fighter(page, 'NPC 1').getByRole('link', { name: 'Manage NPC Items' }),
  ).toHaveAttribute('href', /viewpoint=10:40201/)
})

test('Weapons has keys for a thumb in a small window', async ({ page }) => {
  await page.setViewportSize(compact)
  await page.goto(targeting)
  await key(page, 'Show friendlies').click()
  await select(page, 'Dagan Roe').click()
  const sizes = await screen(page)
    .locator('.arms :is(button, a, .text-field)')
    .evaluateAll((keys) =>
      keys
        .filter((one) => !one.matches('.release, .token'))
        .map((one) => [one.textContent?.trim(), one.getBoundingClientRect().height] as const)
        .filter(([, height]) => height < 44),
    )
  expect(sizes).toEqual([])
  await expect(key(page, 'Attack Selected')).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width: 683, height: 384 })
  await expect(key(page, 'Attack Selected')).toBeInViewport({ ratio: 1 })
  expect((await bar(page).boundingBox())?.height).toBeLessThan(64)
  expect(await fits(page)).toBeLessThanOrEqual(0)
})

test('a lock moves only for those who want motion, and only once', async ({ page }) => {
  await page.goto(targeting)
  const moving = () =>
    screen(page)
      .locator('.targeting')
      .evaluate((view) => view.getAnimations({ subtree: true }).length)
  await select(page, 'Dagan Roe').click()
  expect(await moving()).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(targeting)
  await expect(cards(page)).toHaveCount(5)
  expect(await moving()).toBe(0)
  await select(page, 'Dagan Roe').click()
  expect(await moving()).toBeGreaterThan(0)
  await expect.poll(moving).toBe(0)
  // Sorting moves the card, which must not play the animation again.
  await key(page, 'Weakest').click()
  await expect(cards(page).first()).toContainText('Dagan Roe')
  expect(
    await screen(page)
      .locator('.target.locked')
      .evaluate((one) => one.getAnimations({ subtree: true }).length),
  ).toBe(0)
})

test('Weapons controls stay in place in every state', async ({ page }) => {
  await page.goto(targeting)
  await select(page, 'Dagan Roe').click()
  await expect(bar(page)).toBeVisible()
  const places = () =>
    page.locator('meridian-screen :is(button, input, .scope)').evaluateAll((nodes) =>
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
  await touch(attack(page, 'Alpha Marsh Ox'))
  await touch(select(page, 'Bram Tessel'))
  await touch(key(page, 'Attack Selected'))
  await touch(bar(page).getByRole('button', { name: 'Release Dagan Roe' }))
  await card(page, 'Old Nettle').locator('.scope').hover()
  expect(await places()).toEqual(before)
})

test('the original Weapons page is one press away', async ({ page }) => {
  await page.goto(overview)
  const toggle = page.getByRole('button', { name: 'Original page' })
  await toggle.click()
  await expect(layout(page)).toBeVisible()
  await expect(fighter(page, 'You')).toHaveCount(0)
  await toggle.click()
  await expect(layout(page)).toBeHidden()
})

for (const view of ['Weapons Targeting', 'Weapons Overview'])
  test(`an unknown page called ${view} stays as it is`, async ({ page }) => {
    await page.goto('/native-items.html?view=' + encodeURIComponent(view))
    await expect(page.locator('meridian-stations, meridian-bridge').first()).toBeAttached()
    await expect(screen(page)).toHaveCount(0)
  })
