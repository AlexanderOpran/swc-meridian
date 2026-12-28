import { expect, type Locator, type Page } from '@playwright/test'
import { audit, button, compact, test } from './fixture'

const url = '/native-screens.html?view=Market'
const screen = (page: Page) => page.locator('meridian-screen')
const offers = (page: Page) => screen(page).locator('.offers')
const search = (page: Page) => page.getByRole('searchbox', { name: 'Find a type or a kind' })
const names = (page: Page) => screen(page).locator('.good-name').allTextContents()
const kind = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Kind' }).getByRole('button', { name: new RegExp('^' + name) })

const lists = (page: Page) => page.getByRole('navigation', { name: 'Market lists' })

/** What the original page lists, in its own order. */
const listed = (page: Page) =>
  page.locator('.market-fixture strong').evaluateAll((all) => all.map((name) => name.textContent))

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`Market shows all types and narrows them in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(url)
      await expect(page.locator('.market-fixture')).toBeHidden()
      await expect(page.locator('.horizontal-menu')).toBeHidden()
      expect(await names(page)).toEqual(await listed(page))
      await audit(page, 'meridian-screen')
      expect(await overflow(page)).toBeLessThanOrEqual(0)

      // Everything from here on works with what is already on the page.
      const requests: string[] = []
      page.on('request', (request) => {
        if (!request.url().startsWith('data:')) requests.push(request.url())
      })
      await search(page).fill('armour')
      expect(await names(page)).toEqual(['Dockhand Vest', 'Hull Plate Armour', 'Padded Gauntlets'])
      await expect(page.getByRole('status').filter({ hasText: 'types' })).toHaveText(
        '3 of 37 types',
      )
      await audit(page, 'meridian-screen')
      await button(page, 'Show all').click()
      await expect(offers(page)).toHaveCount(37)
      await button(page, 'Most listed').click()
      expect((await names(page)).slice(0, 2)).toEqual(['Field Dressing', 'Burn Gel'])
      await kind(page, 'Medical Items').click()
      expect(await names(page)).toEqual(['Field Dressing', 'Burn Gel', 'Splint'])
      expect(requests).toEqual([])
      expect(page.url()).toContain(url)
      expect(await overflow(page)).toBeLessThanOrEqual(0)
    })

test('Market keeps every total in one place and says once why nobody bids', async ({ page }) => {
  await page.goto(url)
  const links = lists(page).getByRole('link')
  await expect(links).toHaveText([
    /^\s*Items, 18,796 listed$/,
    /^\s*Ships, 1 listed$/,
    /^\s*Vehicles, 0 listed$/,
    /^\s*Droids, 167 listed$/,
    /^\s*Stations, 0 listed$/,
    /^\s*Facilities, 1 listed$/,
    /^\s*Cities, 0 listed$/,
    /^\s*Materials, 18 listed$/,
  ])
  await expect(links.first()).toHaveAttribute('aria-current', 'page')
  await expect(screen(page).getByText('You are not in a market.')).toHaveCount(1)
  await expect(screen(page)).not.toContainText('bids on')
  await expect(screen(page)).not.toContainText('current bids')
  const edges = await screen(page)
    .locator('.kind-count')
    .evaluateAll((all) => all.map((count) => Math.round(count.getBoundingClientRect().right)))
  expect(new Set(edges).size).toBe(1)
  await expect(page.getByRole('link', { name: 'Traders Lounge' })).toBeVisible()
})

test('a list and a type of the Market open through the links of the page', async ({ page }) => {
  await page.goto(url)
  await lists(page).getByRole('link', { name: 'Droids' }).click()
  await expect(page).toHaveURL(/entity_type=13/)
  await expect(offers(page)).toHaveCount(3)
  // Three types need no search and no order.
  await expect(search(page)).toHaveCount(0)
  await expect(button(page, 'Most listed')).toHaveCount(0)
  await offers(page).filter({ hasText: 'Survey Droid' }).click()
  await expect(page).toHaveURL(/entity_type=13&type_id=\d+/)
  // Nobody has seen how single offers look, so that page stays as the game made it.
  await expect(page.locator('.market-fixture')).toBeVisible()
  await expect(page.locator('.horizontal-menu')).toBeVisible()
  await expect(screen(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Navigate/ })).toBeVisible()
})

test('a picture of the Market opens large through one press on the page', async ({ page }) => {
  await page.goto(url)
  await page.evaluate(() => {
    document.addEventListener('click', ({ target }) => {
      if (target instanceof Element && target.closest('.market-fixture'))
        document.body.dataset.presses = `${Number(document.body.dataset.presses ?? 0) + 1}`
    })
  })
  await button(page, 'Large picture of Aster Moss').click()
  await expect(page.getByRole('dialog', { name: 'Large picture' })).toContainText('Aster Moss')
  await expect(page.locator('body')).toHaveAttribute('data-presses', '1')
  await expect(page).toHaveURL(new RegExp('view=Market$'))
  // The game has no large picture of this one, so nothing pretends to open it.
  await expect(button(page, 'Large picture of Burn Gel')).toHaveCount(0)
  const rules = page.getByRole('link', { name: 'Trophy, rules on Aster Moss' })
  await expect(rules).toHaveAttribute('href', /\/rules\/\?Trophy&ID=\d+$/)
  await expect(rules).toHaveAttribute('target', '_blank')
})

test('an empty list, current bids and the original page each say so', async ({ page }) => {
  await page.goto(url + '&case=empty')
  await expect(screen(page)).toContainText('No vehicles are listed.')
  await audit(page, 'meridian-screen')
  await page.goto(url + '&case=bids')
  await expect(screen(page)).toContainText('You have current bids. See them on the original page.')
  await button(page, 'Original page').click()
  await expect(page.locator('.market-fixture')).toBeVisible()
  await expect(page.locator('.horizontal-menu')).toBeVisible()
  await expect(page.locator('#character_bids')).toContainText('Power Cell')
  await button(page, 'Original page').click()
  await expect(page.locator('.market-fixture')).toBeHidden()
})

test('Market works from the keyboard and starts a narrowed list at its top', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(url + '&case=dense')
  await expect(offers(page)).toHaveCount(259)
  await offers(page).nth(200).focus()
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(1500)
  await kind(page, 'Computers').focus()
  await page.keyboard.press('Space')
  await expect(offers(page)).toHaveCount(14)
  await expect(offers(page).first()).toBeInViewport({ ratio: 0.9 })
  await expect(search(page)).toBeInViewport()
  await search(page).fill('slate')
  await expect(offers(page)).toHaveCount(7)
  await page.keyboard.press('Escape')
  await expect(offers(page)).toHaveCount(14)
  await page.keyboard.press('Escape')
  await expect(offers(page)).toHaveCount(259)
  await expect(search(page)).toBeFocused()
})

test('Market controls stay in place in every state', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(url)
  const box = async (control: Locator) => JSON.stringify(await control.boundingBox())
  async function still(control: Locator) {
    const rest = await box(control)
    await control.hover()
    expect(await box(control)).toBe(rest)
    await page.mouse.down()
    expect(await box(control)).toBe(rest)
    // Let go somewhere else, so nothing is opened.
    await page.mouse.move(700, 82)
    await page.mouse.up()
    await control.focus()
    expect(await box(control)).toBe(rest)
  }
  await still(offers(page).nth(2))
  await still(button(page, 'Large picture of Aster Moss'))
  await still(lists(page).getByRole('link', { name: 'Ships' }))
  await still(kind(page, 'Trophy'))
  const order = button(page, 'Most listed')
  const rest = await box(order)
  await order.click()
  expect(await box(order)).toBe(rest)
  const trophy = await box(kind(page, 'Trophy'))
  await search(page).fill('beak')
  expect(await box(kind(page, 'Trophy'))).toBe(trophy)
})

test('Market reflows at 200% zoom', async ({ page, extension }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(url)
  await extension.zoom200(page)
  await expect(offers(page)).toHaveCount(37)
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  await offers(page).nth(20).focus()
  await expect(offers(page).nth(20)).toBeInViewport({ ratio: 0.9 })
  await audit(page, 'meridian-screen')
})
