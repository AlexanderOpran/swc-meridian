import { expect, type Page } from '@playwright/test'
import { audit, button, capture, test, viewports } from './fixture'

/** Where everything on the page sits, and how far it scrolls. */
function geometry(page: Page) {
  return page.evaluate(() => ({
    scroll: [window.scrollX, window.scrollY, document.documentElement.scrollHeight],
    boxes: Array.from(
      document.querySelectorAll(
        '.swc_header, .swc-content-left, meridian-stations, ' +
          'meridian-bridge, meridian-deck, .inventory_entity_row, .preview-strip',
      ),
      (part) => {
        const { x, y, width, height } = part.getBoundingClientRect()
        return [x, y, width, height]
      },
    ),
  }))
}

async function openDirectory(page: Page) {
  await button(page, 'Navigate').press('Enter')
  const directory = page.getByRole('navigation', { name: 'Game destinations' })
  const field = directory.getByRole('searchbox', { name: 'Find a destination' })
  await expect(field).toBeFocused()
  return { directory, field }
}

const items = '/native-items.html'

for (const theme of ['Nightwatch', 'Daywatch']) {
  test(`hovering Ships keeps Items distinct in ${theme}`, async ({ page, extension }) => {
    await page.setViewportSize({ width: 1366, height: 900 })
    if (theme === 'Daywatch') {
      const popup = await extension.open('popup')
      await popup.getByRole('radio', { name: theme }).click()
      await page.bringToFront()
    }
    await page.goto(items)
    await button(page, 'Game menu').press('Enter')
    const rail = page.locator('#inventorypersonal')
    const current = rail.locator('a[data-meridian-current]')
    await expect(current).toHaveText('Items')
    const ships = rail.getByRole('link', { name: 'Ships', exact: true })
    await rail.scrollIntoViewIfNeeded()
    await ships.hover()
    await expect(ships).toHaveCSS('text-decoration-line', 'none')
    await expect(current).toHaveCSS('text-decoration-line', 'underline')
    const states = await rail.evaluate((node) => {
      const row = (label: string) => {
        const el = Array.from(node.querySelectorAll('a[data-meridian-route]'))
          .find((el) => el.textContent?.trim() === label)
          ?.closest('.inventory-item')
        if (!el) throw new Error('Missing fixture category')
        return getComputedStyle(el).backgroundColor
      }
      return [row('Items'), row('Ships'), row('Droids')]
    })
    // Current, under the pointer and at rest are three different surfaces.
    expect(new Set(states).size).toBe(3)
    await rail.screenshot({
      path: test.info().outputPath('rail-hover-' + theme.toLowerCase() + '.png'),
      animations: 'disabled',
    })
  })
}

for (const viewport of viewports) {
  test(`directory fits and preserves local controls at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto(items)
    await page.addStyleTag({
      content: 'meridian-deck, meridian-bridge { font-family: Verdana, Geneva, sans-serif }',
    })
    const inventory = page.getByRole('searchbox', { name: 'Find an item' })
    await inventory.fill('deep')
    const { directory, field } = await openDirectory(page)
    const current = directory.getByRole('link', { name: 'Items', exact: true })
    await expect(current).toHaveAttribute('aria-current', 'page')
    await expect(current).toHaveCSS('font-family', /Meridian Inter/)
    await expect(page.locator('.game-bar')).toHaveCSS('font-family', /Meridian Inter/)
    await expect(page.locator('#inventorypersonal [data-meridian-current]')).toHaveText('Items')
    await expect(directory.getByRole('heading', { name: 'You', exact: true })).toBeVisible()
    await expect(directory.getByRole('heading', { name: 'Personal inventory' })).toBeVisible()
    await capture(page, 'directory-' + viewport.width)
    if (viewport.width !== 1920) await audit(page, 'meridian-bridge')
    await field.fill('control')
    await expect(directory.getByRole('link')).toHaveText([
      'Equipment',
      'Party',
      'Room Travel',
      'Cockpit',
    ])
    await field.fill('Ships')
    const single = directory.getByRole('link', { name: 'Ships', exact: true })
    await expect(single).toBeVisible()
    expect(await single.evaluate((el) => el.clientWidth)).toBeLessThan(400)
    await field.fill('inventory unknown')
    await expect(directory.getByRole('link')).toHaveCount(0)
    await directory.getByRole('status').getByRole('button', { name: 'Clear search' }).click()
    await expect(field).toHaveValue('')
    await expect(field).toBeFocused()
    await field.fill('material RAW')
    await expect(directory.getByRole('link')).toHaveCount(1)
    await field.press('ArrowDown')
    await expect(directory.getByRole('link', { name: 'Raw Materials' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(button(page, 'Navigate')).toBeFocused()
    await expect(inventory).toHaveValue('deep')
    await expect(directory).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(items + '$'))
  })
}

test('the active destination follows ordinary links across activity boundaries', async ({
  page,
  extension,
}) => {
  await page.goto(items)
  const { field, directory } = await openDirectory(page)
  const link = directory.getByRole('link', { name: 'Equipment', exact: true })
  await field.fill('position equip')
  await expect(directory.getByRole('link')).toHaveCount(1)
  await field.press('ArrowDown')
  await expect(link).toBeFocused()
  await link.press('Enter')
  const dock = page.locator('.swc-content-rightmenu')
  await expect(dock.locator('.menu [data-meridian-current]')).toHaveText('Equipment')
  await expect(
    page.locator('[data-meridian-items], [data-meridian-item-list], meridian-item-detail'),
  ).toHaveCount(0)
  await expect(button(page, 'Game menu')).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#inventorypersonal [data-meridian-current]')).toHaveCount(0)
  await expect(button(page, 'Personal Notes')).toBeVisible()
  await capture(page, 'equipment-shell')
  const nativeFilter = page.getByRole('searchbox', { name: 'Filter nearby equipment' })
  await nativeFilter.fill('survey')
  await expect(page.getByText('Winter light')).toBeVisible()
  await openDirectory(page)
  await page.keyboard.press('Escape')
  await expect(nativeFilter).toHaveValue('survey')
  await expect(page.locator('.equipment-example [data-meridian-owned]')).toHaveCount(0)
  await extension.zoom200(page)
  await expect(nativeFilter).toHaveValue('survey')
  await audit(page, 'meridian-bridge')
  const quick = page.getByRole('navigation', { name: 'Quick access' })
  await quick.getByRole('link', { name: 'Party' }).press('Enter')
  await expect(quick.getByRole('link', { name: 'Party' })).toHaveAttribute('aria-current', 'page')
  await openDirectory(page)
  await button(page, 'Close').press('Enter')
  await expect(button(page, 'Navigate')).toBeFocused()
  await quick.getByRole('link', { name: 'Items' }).press('Enter')
  await expect(button(page, 'Inspect Northline 4')).toHaveCount(1)
})

test('links disappear on permission, action or identity changes without moving focus', async ({
  page,
}) => {
  await page.goto(items)
  const { field, directory } = await openDirectory(page)
  const source = page.locator('.menu a[href="?view=Equipment"]')
  const link = directory.getByRole('link', { name: 'Equipment' })
  async function checkWithdrawal(attr: string, value: string) {
    await source.evaluate((el, pair) => el.setAttribute(pair[0], pair[1]), [attr, value] as const)
    await expect(link).toHaveCount(0)
    await source.evaluate((el, name) => el.removeAttribute(name), attr)
    await expect(link).toBeVisible()
  }
  await checkWithdrawal('target', '_blank')
  await checkWithdrawal('onclick', 'return false')
  await checkWithdrawal('hidden', '')
  await checkWithdrawal('ping', '/')
  await checkWithdrawal('aria-disabled', 'true')
  await field.fill('Items')
  const icon = page.locator('#inventorypersonal a.itemsIcon')
  await icon.evaluate((el) => el.setAttribute('href', '?entityType=Ships'))
  await expect(directory.getByRole('link')).toHaveCount(0)
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('Items')
  await expect(page.locator('meridian-deck')).toHaveCount(1)
})

test('preserves changing announcements and the original banner through disable', async ({
  page,
  extension,
}) => {
  await page.goto(items)
  const scenery = page.locator('.header_header')
  const hero = await scenery.elementHandle()
  await expect(page.locator('meridian-bridge')).toHaveCount(1)
  await expect(scenery).toBeHidden()
  const field = page.getByRole('searchbox', { name: 'Find an item' })
  await field.fill('Northline')
  await scenery.evaluate((el) => {
    const message = document.createElement('a')
    message.href = '#announcement'
    message.textContent = 'New game notice'
    el.firstElementChild?.append(message)
  })
  const notice = page.getByRole('link', { name: 'New game notice' })
  await expect(notice).toBeVisible()
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('Northline')
  await notice.evaluate((el) => el.remove())
  await expect(scenery).toBeHidden()
  await scenery.evaluate((el) => el.setAttribute('tabindex', '0'))
  await expect(scenery).toBeVisible()
  await scenery.evaluate((el) => el.removeAttribute('tabindex'))
  await expect(scenery).toBeHidden()
  const popup = await extension.open('popup')
  const master = popup.getByRole('switch', { name: 'Meridian enabled' })
  await master.click()
  await expect(scenery).toBeVisible()
  expect(await scenery.evaluate((node, source) => node === source, hero)).toBe(true)
  await expect(
    page.locator(
      'meridian-bridge, [data-meridian-route], [data-meridian-insignia], [data-meridian-scenery]',
    ),
  ).toHaveCount(0)
  await master.click()
  await expect(page.locator('meridian-bridge')).toHaveCount(1)
  await expect(scenery).toBeHidden()
})

test('compact keyboard order follows navigation, new messages and inventory actions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(items + '?case=news')
  const bridge = page.locator('meridian-bridge')
  await expect(bridge).toHaveCount(1)
  await page.getByRole('button', { name: 'Skip to items' }).focus()
  await page.keyboard.press('Tab')
  await expect(bridge.getByRole('button', { name: 'Navigate' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(bridge.getByRole('button', { name: 'Game menu' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(bridge.getByRole('button', { name: 'Personal Notes' })).toBeFocused()
  // A phone only shows the lamps that are lit.
  await page.keyboard.press('Tab')
  const lamps = bridge.getByRole('navigation', { name: 'News and messages' }).getByRole('link')
  await expect(lamps).toHaveCount(1)
  await expect(lamps).toHaveAccessibleName('Messages, 2 New Messages')
  await expect(lamps).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: /4 with warnings/ })).toBeFocused()
  // The layout keys share the first line with the title. The search has the second one.
  await page.keyboard.press('Tab')
  await expect(button(page, 'By location')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'List')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('searchbox', { name: 'Find an item' })).toBeFocused()
})

test('the compass responds immediately, can be interrupted and honors reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(items)
  const compass = page.locator('meridian-bridge .navigate')
  const panel = page.getByRole('dialog', { name: 'Navigate' })
  const initial = await compass.boundingBox()
  await compass.press('Enter')
  const search = page.getByRole('searchbox', { name: 'Find a destination' })
  await expect(search).toBeFocused()
  await expect(panel).toHaveCSS('animation-duration', '0.16s')
  await search.press('Escape')
  await expect(compass).toBeFocused()
  await expect(panel).toHaveCount(0)
  await compass.press('Enter')
  await search.fill('droids')
  await expect(
    page.getByRole('navigation', { name: 'Game destinations' }).getByRole('link'),
  ).toHaveCount(1)
  expect(await compass.boundingBox()).toEqual(initial)
  await search.press('Escape')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await compass.press('Enter')
  await expect(search).toBeFocused()
  await expect(panel).toHaveCSS('animation-name', 'none')
  await expect(compass.locator('svg path').last()).toHaveCSS('transition-duration', '0s')
  await search.press('Tab')
  await expect(button(page, 'Close')).toBeFocused()
})

test('directory and rail share symbols with the original links and respect extra game content', async ({
  page,
}) => {
  await page.goto(items)
  const rail = page.locator('.swc-content-rightmenu')
  const control = rail.locator('.menu a[href="?view=Equipment"]')
  const custom = control.locator('[data-meridian-insignia]')
  await expect(custom).toHaveCount(1)
  await expect(rail.locator('#inventorypersonal [data-meridian-insignia]')).toHaveCount(11)
  const { directory, field } = await openDirectory(page)
  const entry = directory.getByRole('link', { name: 'Equipment', exact: true })
  const silhouette = await entry.locator('svg.station path').first().getAttribute('d')
  expect(await custom.locator('path').first().getAttribute('d')).toBe(silhouette)
  await control.evaluate((el) => el.prepend(document.createElement('span')))
  await expect(custom).toHaveCount(0)
  await expect(control.locator('span')).toHaveCount(1)
  await expect(field).toBeFocused()
  await control.locator('span').evaluate((el) => el.remove())
  await expect(custom).toHaveCount(1)
  await expect(field).toBeFocused()
})

for (const viewport of [...viewports, { width: 1280, height: 641 }, { width: 683, height: 384 }]) {
  test(`the game menu opens over the page at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto(items)
    const menu = button(page, 'Game menu')
    const activities = page.locator('.swc-content-rightmenu')
    const pages = page.locator('.header_topmenu')
    await expect(button(page, 'Inspect Northline 4')).toBeVisible()
    await menu.focus()
    const before = await geometry(page)
    await menu.press('Enter')
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
    expect(await geometry(page)).toEqual(before)
    // Both halves meet without a gap, and nothing covers them.
    const [left, right] = [await activities.boundingBox(), await pages.boundingBox()]
    if (!left || !right) throw new Error('Expected both game menus')
    if (viewport.width < 600) expect(right.y).toBeCloseTo(left.y + left.height, 0)
    else expect(right.x).toBeCloseTo(left.x + left.width, 0)
    await activities.getByRole('link', { name: 'Ships', exact: true }).last().click({ trial: true })
    await pages.getByRole('link', { name: 'Rules', exact: true }).click({ trial: true })
    await audit(page, 'meridian-bridge')
    await capture(page, 'game-menu-' + viewport.width)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await expect(menu).toBeFocused()
    expect(await geometry(page)).toEqual(before)

    await menu.click()
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
    const personal = activities.locator('#inventorypersonal')
    await personal.getByText('Personal', { exact: true }).click()
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
    // The end of the bar is empty, so a press there closes the menu.
    await page.mouse.click(viewport.width - 3, 20)
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(await geometry(page)).toEqual(before)
  })
}

test('Tab goes from the menu button through the game menu and out again', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(items)
  const menu = button(page, 'Game menu')
  const activities = page.locator('.swc-content-rightmenu')
  await menu.press('Enter')
  await page.keyboard.press('Tab')
  const first = activities.getByRole('link').first()
  await expect(first).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(menu).toBeFocused()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await activities.getByRole('link').last().focus()
  await page.keyboard.press('Tab')
  const pages = page.locator('.header_topmenu')
  await expect(pages.getByRole('link').first()).toBeFocused()
  await pages.getByRole('link').last().focus()
  await page.keyboard.press('Tab')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  const rail = page.getByRole('navigation', { name: 'Quick access' })
  await expect(rail.getByRole('button', { name: 'Personal Notes' })).toBeFocused()
})

test('a pinned reading steps aside for the game menu and comes back', async ({ page }) => {
  await page.goto(items)
  await button(page, 'Inspect Deepwell').click()
  const reading = page.getByRole('dialog', { name: 'Item details' })
  await expect(reading).toBeVisible()
  const menu = button(page, 'Game menu')
  await menu.press('Enter')
  await expect(reading).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await expect(reading).toBeVisible()
})

test('the rail, the activity menu and Navigate list destinations in one order', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(items)
  const assets = ['Items', 'Ships', 'Vehicles', 'Droids']
  const others = [
    'NPCs',
    'Creatures',
    'Stations',
    'Facilities',
    'Cities',
    'Planets',
    'Raw Materials',
  ]
  const you = ['Character', 'Equipment', 'Party']
  const rail = page.getByRole('navigation', { name: 'Quick access' })
  await expect(rail.getByRole('link')).toHaveText([...you, ...assets, 'Room Travel', 'Cockpit'])
  await button(page, 'Personal inventory').click()
  const routes = page.getByRole('navigation', { name: 'Game activities' })
  await expect(routes.getByRole('link')).toHaveText([...assets, ...others])
  await page.keyboard.press('Escape')
  const { directory } = await openDirectory(page)
  await expect(directory.getByRole('link')).toHaveText([
    ...you,
    'Journal',
    ...assets,
    ...others,
    'Room Travel',
    'Cockpit',
    'Market',
    'Vendors',
    'Faction',
    'Messages',
    'Events',
    'Inventory Events',
    'Combat Events',
    'Sim News',
    'GNS',
    'Members',
    'Chat',
    'Community',
    'Rules',
    'Settings',
  ])
})

for (const height of [768, 641]) {
  test(`the rail fits a window ${height}px high with full-size stations`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height })
    await page.goto(items)
    const rail = page.getByRole('navigation', { name: 'Quick access' })
    await expect(rail.getByRole('link')).toHaveCount(9)
    const heights = await rail
      .locator('a, button')
      .evaluateAll((stations) => stations.map((station) => station.getBoundingClientRect().height))
    expect(heights).toHaveLength(11)
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
    const host = page.locator('meridian-stations')
    expect(await host.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0)
  })
}

test('Navigate clears its search and tells which items are already selected', async ({ page }) => {
  await page.goto(items)
  await page.getByRole('checkbox', { name: 'Select Deepwell', exact: true }).check()
  const { directory, field } = await openDirectory(page)
  const clear = directory.getByRole('button', { name: 'Clear search' })
  await expect(clear).toHaveCount(0)
  await field.fill('ember')
  const results = directory.getByRole('region', { name: 'Items on this page' })
  await expect(results.getByRole('button', { name: /^Deepwell .*Selected Inspect$/ })).toBeVisible()
  const winter = results.getByRole('button', { name: /^Winter light .*Inspect$/ })
  await expect(winter).not.toContainText('Selected')
  await winter.focus()
  await expect(directory.getByText('Enter Inspect')).toBeVisible()
  await clear.click()
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
  await expect(clear).toHaveCount(0)
})

test('a phone names the current activity and keeps its three keys on screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto(items)
  const place = page.locator('meridian-bridge .activity')
  await expect(place).toHaveText('Personal inventory')
  await expect(place).toBeInViewport({ ratio: 1 })
  await Promise.all(
    ['Navigate', 'Game menu', 'Personal Notes'].map((name) =>
      expect(button(page, name)).toBeInViewport({ ratio: 1 }),
    ),
  )
  await capture(page, 'phone-activity')
  const { directory } = await openDirectory(page)
  await directory.getByRole('link', { name: 'Equipment', exact: true }).click()
  await expect(place).toHaveText('Equipment')
  await expect(place).toBeInViewport({ ratio: 1 })
})

test('the weapons pages are named in the bar, lit in the rail and one menu apart', async ({
  page,
}) => {
  await page.goto('/native-screens.html?view=Weapons%20Overview')
  const activities = page.getByRole('navigation', { name: 'Game activities' })
  const opener = activities.getByRole('button', { name: 'Weapons Overview' })
  await expect(opener).toBeVisible()
  await expect(
    page.locator('meridian-stations').getByRole('link', { name: 'Weapons Overview' }),
  ).toHaveAttribute('aria-current', 'page')
  await opener.press('ArrowDown')
  await expect(activities.getByRole('link', { name: 'Weapons Targeting' })).toBeFocused()
  await expect(activities.getByRole('link', { name: 'Weapons Overview' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('the account key keeps the name of the player where only its mark has room', async ({
  page,
}) => {
  await page.goto(items)
  const account = page.getByRole('navigation', { name: 'Account' }).getByRole('button')
  const name = account.getByText(/\S/)
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(name).toBeInViewport({ ratio: 1 })
  const label = (await name.textContent()) ?? ''
  const wide = await account.boundingBox()
  await page.setViewportSize({ width: 1170, height: 605 })
  await expect.poll(async () => (await account.boundingBox())?.width).toBeLessThan(wide?.width ?? 0)
  await expect(account).toHaveAccessibleName(label)
})
