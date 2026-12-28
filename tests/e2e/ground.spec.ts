import { expect, type Page } from '@playwright/test'
import { audit, compact, test, viewports } from './fixture'

const url = (view: string, scenario = '') =>
  `/native-screens.html?view=${encodeURIComponent(view)}${scenario && '&case=' + scenario}`
const travel = (scenario?: string) => url('Ground Travel', scenario)
const scanner = (scenario?: string) => url('Scanner', scenario)
const layout = (page: Page) => page.locator('.cockpit_layout')
const screen = (page: Page) => page.locator('meridian-screen')
const field = (page: Page) => screen(page).locator('.field')
const map = (page: Page) => field(page).getByRole('button')
const go = (page: Page) => screen(page).getByRole('button', { name: /^Go/ })
const beside = (page: Page, name: string) => screen(page).getByRole('region', { name, exact: true })

/** The middle of a square, in pixels from the corner of the map. */
async function middle(page: Page, x: number, y: number) {
  const box = await field(page).boundingBox()
  if (!box) throw new Error('No map')
  return { x: ((x + 0.5) * box.width) / 22, y: ((y + 0.5) * box.height) / 22 }
}
const press = async (page: Page, x: number, y: number) =>
  map(page).click({ position: await middle(page, x, y) })
/** The values of the original form and how often it was sent. */
const original = (page: Page) =>
  page.evaluate(() => ({
    x: document.querySelector<HTMLInputElement>('#destX')?.value,
    y: document.querySelector<HTMLInputElement>('#destY')?.value,
    sent: document.querySelector<HTMLElement>('[data-presses]')?.dataset.presses,
  }))

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of viewports)
    test(`Ground Travel sets a goal and goes there once in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(travel('fight'))
      await expect(layout(page)).toBeHidden()
      await expect(beside(page, 'Fight')).toContainText('Between your square and 10, 8')
      await audit(page, 'meridian-screen')
      await press(page, 9, 4)
      await expect(go(page)).toHaveText('Go to 9, 4')
      expect(await original(page)).toEqual({ x: '9', y: '4', sent: '0' })
      await go(page).click()
      expect(await original(page)).toMatchObject({ sent: '1' })
      await expect(screen(page).locator('.ground-notice')).toHaveText('You walked to 9, 4.')
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(wide).toBeLessThanOrEqual(0)
    })

test('nothing looks chosen until a square is picked, and one press still walks', async ({
  page,
}) => {
  await page.goto(travel())
  await expect(go(page)).toHaveText('Go to 0, 0')
  await expect(go(page)).toBeEnabled()
  await expect(go(page)).not.toHaveClass(/primary/)
  await expect(field(page).locator('.course')).toHaveCount(0)
  await press(page, 9, 4)
  await expect(go(page)).toHaveClass(/primary/)
  await expect(field(page).locator('.course')).toHaveCount(1)
  // The page's start values are a real square, so they must stay reachable.
  await press(page, 0, 0)
  await expect(go(page)).toHaveClass(/primary/)
  await page.goto(travel())
  await go(page).click()
  expect(await original(page)).toEqual({ x: '0', y: '0', sent: '1' })
})

test('a key picks the edge straight ahead, and only Go walks there', async ({ page }) => {
  await page.goto(travel())
  const edge = (name: RegExp) => screen(page).getByRole('button', { name })
  await edge(/^Right edge/).click()
  await expect(go(page)).toHaveText('Go to 21, 11')
  await expect(go(page)).toHaveClass(/primary/)
  await expect(edge(/^Right edge/)).toHaveAttribute('aria-pressed', 'true')
  await edge(/^Upper edge/).click()
  await expect(edge(/^Right edge/)).toHaveAttribute('aria-pressed', 'false')
  expect(await original(page)).toEqual({ x: '6', y: '0', sent: '0' })
  await go(page).click()
  expect(await original(page)).toMatchObject({ sent: '1' })
})

test('the arrows, the keys beside a number and the list all move the same goal', async ({
  page,
}) => {
  await page.goto(travel())
  // Without a goal the arrows start at the player's square, 6, 11.
  await map(page).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await expect(go(page)).toHaveText('Go to 8, 12')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(go(page)).toHaveText('Go to 8, 10')
  await expect(map(page)).toHaveAccessibleName(/8, 10\. Range 2/)
  await screen(page).getByRole('button', { name: 'Y one more' }).click()
  await expect(go(page)).toHaveText('Go to 8, 11')
  const enemy = beside(page, 'On the map').getByRole('button').first()
  await expect(enemy).toContainText('Enemy creatures')
  await enemy.click()
  await expect(enemy).toHaveAttribute('aria-pressed', 'true')
  await expect(go(page)).toHaveText('Go to 11, 7')
  expect(await original(page)).toEqual({ x: '11', y: '7', sent: '0' })
})

test('a number that no square has is kept, and nothing can be sent with it', async ({ page }) => {
  await page.goto(travel())
  const x = screen(page).getByRole('spinbutton', { name: 'X' })
  await x.fill('40')
  await expect(go(page)).toBeDisabled()
  await expect(x).toHaveAttribute('aria-invalid', 'true')
  await x.fill('4')
  await expect(go(page)).toBeEnabled()
  await expect(go(page)).toHaveText('Go to 4, 0')
})

test('the map tells what a square holds before anything is pressed', async ({ page }) => {
  await page.goto(travel())
  await field(page).hover({ position: await middle(page, 11, 7) })
  const foot = screen(page).locator('.map-foot')
  await expect(foot).toHaveText('11, 7Enemy creatures, Range 6')
  await expect(beside(page, 'On the map').locator('.lit')).toContainText('Enemy creatures')
  expect(await original(page)).toEqual({ x: '0', y: '0', sent: '0' })
})

test('the scanner and the map point at each other', async ({ page }) => {
  await page.goto(scanner('dense'))
  await expect(layout(page)).toBeHidden()
  const groups = screen(page).locator('.sight-group')
  await expect(groups.first()).toContainText('Ridge Hound')
  await groups.first().hover()
  await expect(field(page).locator('.contact.lit')).toHaveCount(1)
  await press(page, 14, 13)
  const single = screen(page).locator('[data-spot="14 13"]')
  await expect(single).toHaveClass(/lit/)
  await expect(single).toBeInViewport()
  const attack = single.getByRole('link', { name: /Attack/ })
  await expect(attack).toHaveAttribute('href', /Ground%20Attack/)
})

test('a fight runs, can be held, and stands still for whoever asked for less motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(travel('fight'))
  const light = field(page).locator('canvas.fight')
  await expect(light).toHaveAttribute('data-running')
  const lit = () =>
    light.evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
      return !!data?.some((value) => value > 0)
    })
  await expect.poll(lit).toBe(true)
  await screen(page).getByRole('button', { name: 'Hold the fight' }).click()
  await expect(light).toHaveCount(0)
  await expect(field(page).locator('.fire-lines.still')).toHaveCount(1)
  await screen(page).getByRole('button', { name: 'Show the fight' }).click()
  await expect(light).toHaveCount(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(light).toHaveCount(0)
  await expect(field(page).locator('.burst')).toHaveCount(2)
  await expect(screen(page).getByRole('button', { name: /the fight/ })).toHaveCount(0)
})

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [viewports[0] ?? compact, compact])
    test(`a walk under way shows its way and stops once in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(travel('walking'))
      const walk = beside(page, 'Walk under way')
      await expect(walk).toContainText('You are walking to 10, 8')
      await expect(walk).toContainText('12 Minutes 40 Seconds')
      await expect(field(page).locator('.course')).toHaveCount(1)
      await audit(page, 'meridian-screen')
      // During a walk the rows are no buttons.
      await expect(beside(page, 'On the map').getByRole('button')).toHaveCount(0)
      const stop = walk.getByRole('button', { name: 'Abort' })
      await stop.hover()
      expect(await original(page)).toMatchObject({ sent: '0' })
      await stop.click()
      expect(await original(page)).toMatchObject({ sent: '1' })
      await expect(screen(page).locator('.ground-notice')).toHaveText('You stopped traveling.')
      await expect(go(page)).toBeVisible()
    })

test('calm ground moves nothing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(travel('empty'))
  await expect(map(page)).toBeVisible()
  await expect(field(page).locator('canvas')).toHaveCount(0)
  await expect(beside(page, 'Fight')).toHaveCount(0)
})

test('the original page is one press away and keeps the goal', async ({ page }) => {
  await page.goto(travel())
  await press(page, 3, 5)
  const toggle = screen(page).getByRole('button', { name: 'Original page' })
  await toggle.click()
  await expect(layout(page)).toBeVisible()
  await expect(page.locator('#destX')).toHaveValue('3')
  await page.locator('#destY').fill('8')
  await toggle.click()
  await expect(go(page)).toHaveText('Go to 3, 8')
})

test('a finger has room for every key, and no key moves under it', async ({ page }) => {
  await page.setViewportSize(compact)
  await page.goto(travel('fight'))
  const keys = screen(page).locator('.ground :is(button, a.key):not(.field-key)')
  await expect(keys.first()).toBeVisible()
  const heights = await keys.evaluateAll((all) =>
    all.map((key) => key.getBoundingClientRect().height),
  )
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(36)
  await go(page).hover()
  const before = await go(page).boundingBox()
  await page.mouse.down()
  expect(await go(page).boundingBox()).toEqual(before)
  await page.mouse.move(0, 0)
  await page.mouse.up()
  expect(await original(page)).toMatchObject({ sent: '0' })
})
