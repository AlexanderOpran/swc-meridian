import { expect, type Locator, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

const url = '/native-screens.html?view=Equipment'

/** Every state of the original page that a press could change. */
const original = (page: Page) =>
  page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>('#pv_form .item_box')]
    const name = (card: Element | undefined) =>
      card?.querySelector('.desc_wrap strong')?.textContent.trim() ?? ''
    return {
      held: name(cards.find((card) => card.querySelector('.drag_item[style*="outline"]'))),
      answer: document.querySelector('.flash-msg')?.textContent.trim() ?? '',
      worn: [...document.querySelectorAll<HTMLImageElement>('.drag_equipped_item')].map(
        ({ title }) => title,
      ),
      checked: cards.filter((card) => card.querySelector('.check_wrap input:checked')).map(name),
    }
  })

const body = (page: Page) => page.getByRole('group', { name: 'On the body' })
const place = (page: Page, code: number) => body(page).locator(`[data-slot="${code}"]`)
const [chest, back, secondary, belt, primary] = [4, 2, 8, 32, 16]
const check = (page: Page, name: string) =>
  page.getByRole('checkbox', { name: 'Select ' + name, exact: true })
const card = (page: Page, name: string) =>
  page.locator('meridian-screen li.gear').filter({ has: check(page, name) })
const pick = (page: Page, name: string) => card(page, name).locator('.gear-main')
const hand = (page: Page) => page.getByRole('region', { name: 'In hand' })
const dock = (page: Page) => page.getByRole('region', { name: 'Selected gear' })
const tally = (page: Page) => page.locator('meridian-screen .count-shown')

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`Equipment places gear with two presses in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(url)
      await expect(page.locator('.cockpit_layout')).toBeHidden()
      await expect(tally(page)).toHaveText('17 items, 7 equipped')
      await audit(page, 'meridian-screen')
      await pick(page, 'Blue forge').click()
      await expect(hand(page)).toContainText('Blue forge')
      // Its height can end on a part of a pixel.
      await expect(hand(page)).toBeInViewport({ ratio: 0.98 })
      expect(await original(page)).toMatchObject({ held: 'Blue forge' })
      await audit(page, 'meridian-screen')
      // On a phone the body is far away, so the hand itself names the free places.
      const target =
        viewport === compact
          ? hand(page).getByRole('button', { name: 'Secondary' })
          : place(page, secondary)
      await target.click()
      expect(await original(page)).toMatchObject({
        held: '',
        answer: 'Blue forge has been equipped.',
      })
      await expect(hand(page)).toContainText('Blue forge has been equipped.')
      await expect(hand(page)).toBeInViewport({ ratio: 0.98 })
      await expect(place(page, secondary)).toContainText('Work gauntlet')
      await expect(card(page, 'Blue forge')).toContainText('Equipped to Secondary')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    })

test('Equipment keeps the checked set apart from the thing in hand', async ({ page }) => {
  await page.goto(url)
  await check(page, 'Northline 4').check()
  await check(page, 'Harbor pip').check()
  await pick(page, 'Storm lantern').click()
  await expect(dock(page)).toContainText('2 selected')
  await expect(hand(page)).toContainText('Storm lantern')
  expect(await original(page)).toMatchObject({
    held: 'Storm lantern',
    checked: ['Northline 4', 'Harbor pip'],
  })
  // What the list no longer shows is still named.
  await page.getByRole('searchbox', { name: 'Find gear' }).fill('harbor')
  await expect(dock(page)).toContainText('1 out of view')
  await dock(page).getByRole('button', { name: 'Deselect Northline 4' }).click()
  expect((await original(page)).checked).toEqual(['Harbor pip'])

  await dock(page).getByRole('combobox').selectOption('Equip Selected Items')
  await expect(dock(page)).toContainText('Equips any selected items to your character.')
  await pick(page, 'Harbor pip').press('Enter')
  await page.keyboard.press('Escape')
  await dock(page).getByRole('button', { name: 'Process' }).click()
  expect(await original(page)).toMatchObject({
    answer: 'Equip Selected Items: 1 done.',
    checked: [],
  })
  await expect(hand(page)).toContainText('Equip Selected Items: 1 done.')
  await expect(dock(page)).toHaveCount(0)
})

test('Equipment works from the keyboard and returns to where the hand was', async ({ page }) => {
  await page.goto(url)
  await place(page, chest).focus()
  await page.keyboard.press('ArrowDown')
  await expect(place(page, belt)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowRight')
  await expect(place(page, primary)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(hand(page)).toContainText('Coastal survey')
  // The keyboard waits at the first free place.
  await expect(place(page, secondary)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(hand(page)).toContainText('Nothing in hand')
  await expect(place(page, primary)).toBeFocused()
  expect(await original(page)).toMatchObject({ held: '' })

  await pick(page, 'Toolrunner').press('Enter')
  await expect(place(page, belt)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(place(page, belt)).toContainText('Tool belt')
  await expect(place(page, belt)).toBeFocused()
})

test('Equipment narrows to what fits an empty place and shows all again', async ({ page }) => {
  await page.goto(url)
  await place(page, belt).click()
  await expect(tally(page)).toHaveText('3 of 17 shown')
  expect((await original(page)).held).toBe('')
  const search = page.getByRole('searchbox', { name: 'Find gear' })
  await search.fill('nothing like this')
  await expect(page.getByText('Nothing here matches.')).toBeVisible()
  await page.getByRole('button', { name: 'Show all gear' }).click()
  await expect(search).toBeFocused()
  await expect(tally(page)).toHaveText('17 items, 7 equipped')
  await page.getByRole('combobox', { name: 'Owner' }).selectOption('Rusk Adair')
  await expect(tally(page)).toHaveText('2 of 17 shown')
  await expect(card(page, 'Deepwell')).toContainText('On someone else')
})

test('Equipment shows where gear could go before anything is moved', async ({ page }) => {
  await page.goto(url)
  const before = await original(page)
  await pick(page, 'Emberhand').hover()
  const lit = page.locator('meridian-screen .socket.suits')
  await expect(lit).toHaveCount(3)
  await page.mouse.move(1, 1)
  await expect(lit).toHaveCount(0)
  await place(page, back).hover()
  await expect(card(page, 'Long haul')).toHaveClass(/sighted/)
  expect(await original(page)).toEqual(before)
})

test('Equipment leaves what it cannot know alone while something is in hand', async ({ page }) => {
  await page.goto(url)
  await pick(page, 'Harbor pip').click()
  // The game may stow it there or take the pack instead. Only the original page shows which.
  await expect(pick(page, 'Long haul')).toBeDisabled()
  await pick(page, 'Long haul').dispatchEvent('click')
  await expect(place(page, 512)).toBeDisabled()
  await place(page, 512).dispatchEvent('click')
  expect(await original(page)).toMatchObject({ held: 'Harbor pip' })
  await place(page, chest).click()
  expect(await original(page)).toMatchObject({ held: 'Work vest' })
  await hand(page).getByRole('button', { name: 'Drop to floor' }).click()
  expect(await original(page)).toMatchObject({ held: '', answer: 'Work vest has been dropped.' })
  await expect(tally(page)).toHaveText('17 items, 6 equipped')
})

test('Equipment states a limit before the attempt and leaves the answer to the game', async ({
  page,
}) => {
  await page.goto(url)
  const name = 'Samples from the western basin beyond the last relay'
  await expect(card(page, name)).toContainText('5.6 kg over the limit')
  await pick(page, name).click()
  await expect(hand(page)).toContainText('5.6 kg over the limit')
  await expect(hand(page).getByRole('button', { name: 'View Contents' })).toBeVisible()
  await place(page, 256).click()
  // The refusal comes to the hand, in the game's own words, and stays until the player goes on.
  await expect(hand(page)).toContainText(`You cannot carry ${name}. It is too heavy.`)
  await expect(page.locator('#flashmsgArea')).toBeHidden()
  await hand(page).getByRole('button', { name: 'Close message' }).click()
  await expect(hand(page)).toContainText('Nothing in hand')
  // The same refusal twice is still an answer.
  await pick(page, name).click()
  await place(page, 256).click()
  await expect(hand(page)).toContainText(`You cannot carry ${name}. It is too heavy.`)
})

test('Equipment names the outcome when the page changes without a word', async ({ page }) => {
  await page.goto(url + '&case=quiet')
  await pick(page, 'Toolrunner').click()
  await place(page, belt).click()
  await expect(hand(page)).toContainText('Tool belt is on Belt')
})

test('Equipment opens the facts behind Info without a word to the page', async ({ page }) => {
  await page.goto(url)
  const before = await original(page)
  const key = card(page, 'Long haul').getByRole('button', { name: /^Info/ })
  await key.click()
  const facts = page.getByRole('region', { name: 'Info on Long haul' })
  await expect(facts).toContainText('Weight Cap')
  await expect(facts.getByRole('meter')).toHaveCount(2)
  await audit(page, 'meridian-screen')
  await page.keyboard.press('Escape')
  await expect(facts).toBeHidden()
  await expect(key).toBeFocused()
  expect(await original(page)).toEqual(before)
})

for (const width of [390, 1024, 1366, 1920])
  test(`Equipment shows every name in full at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(url)
    await expect(card(page, 'Northline 4')).toBeVisible()
    const cut = await page
      .locator('meridian-screen :is(.gear strong, .gear-words, .socket-name, .outfit-head h2)')
      .evaluateAll((nodes) =>
        nodes
          .filter(
            (node) =>
              node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1,
          )
          .map((node) => node.textContent),
      )
    expect(cut).toEqual([])
    const outside = await page.locator('meridian-screen .outfit').evaluate((outfit) => {
      const edge = outfit.getBoundingClientRect().right
      return [...outfit.querySelectorAll('.socket-name')]
        .filter((name) => name.getBoundingClientRect().right > edge)
        .map((name) => name.textContent)
    })
    expect(outside).toEqual([])
  })

test('the original Equipment page is one press away and an unknown one stays as it is', async ({
  page,
}) => {
  await page.goto(url)
  const toggle = page.getByRole('button', { name: 'Original page' })
  await toggle.click()
  await expect(page.locator('.cockpit_layout')).toBeVisible()
  await expect(pick(page, 'Northline 4')).toHaveCount(0)
  await toggle.click()
  await expect(page.locator('.cockpit_layout')).toBeHidden()
  await page.goto('/native-items.html?view=Equipment')
  await expect(page.locator('meridian-stations, meridian-bridge').first()).toBeAttached()
  await expect(page.locator('meridian-screen')).toHaveCount(0)
})

test('Equipment controls stay in place in every state', async ({ page }) => {
  await page.goto(url)
  await check(page, 'Gannet').check()
  await page.mouse.move(1, 1)
  const places = () =>
    page.locator('meridian-screen :is(button, .check-key, select)').evaluateAll((nodes) =>
      nodes
        .filter((node) => !node.closest('.hand-back'))
        .map((node) => {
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
  await touch(place(page, chest))
  await touch(pick(page, 'Gannet'))
  await touch(check(page, 'Work vest'))
  // Taking something up moves nothing either.
  await pick(page, 'Work vest').click()
  await page.mouse.move(1, 1)
  expect(await places()).toEqual(before)
})
