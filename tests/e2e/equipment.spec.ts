import { expect, type Locator, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

const url = '/native-screens.html?view=Equipment'

/** Everything on the original page that a press could change. */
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
const [chest, back, secondary, belt, primary, implant] = [4, 2, 8, 32, 16, 2048]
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
      // Heights can be fractions of a pixel.
      await expect(hand(page)).toBeInViewport({ ratio: 0.98 })
      expect(await original(page)).toMatchObject({ held: 'Blue forge' })
      await audit(page, 'meridian-screen')
      // On a phone the body can be out of view, so the hand offers the free places as keys.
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
  // Checked gear that a filter hides is still named.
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
  await expect(place(page, primary)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(place(page, secondary)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(place(page, belt)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(place(page, implant)).toBeFocused()
  await place(page, primary).focus()
  await page.keyboard.press('Enter')
  await expect(hand(page)).toContainText('Coastal survey')
  // The focus is on the first free place.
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

test('Equipment draws what belongs in each empty place', async ({ page }) => {
  await page.goto(url + '&case=empty')
  const signs = page.locator('meridian-screen .socket .slot-sign')
  await expect(signs).toHaveCount(15)
  // Only Utility #1 and #2, and Custom #1 and #2, share a picture.
  const pictures = await signs.evaluateAll((nodes) =>
    nodes.map((node) =>
      [...node.querySelectorAll('g path')].map((path) => path.getAttribute('d')).join(),
    ),
  )
  expect(new Set(pictures).size).toBe(13)
  await expect(page.locator('meridian-screen .piece.worn')).toHaveCount(0)
})

test('Equipment dresses the figure in what is worn', async ({ page }) => {
  await page.goto(url)
  const drawing = page.locator('meridian-screen .mannequin')
  // Head, back, chest and the right hand are in use. The pack has a second layer for its straps.
  await expect(drawing.locator('.tie.worn')).toHaveCount(4)
  await expect(drawing.locator('.tie.locked')).toHaveCount(2)
  await expect(drawing.locator('.piece.worn')).toHaveCount(5)
  await expect(drawing.locator('.aimed')).toHaveCount(0)
  await place(page, belt).hover()
  await expect(drawing.locator('.tie.aimed')).toHaveCount(1)
  await expect(drawing.locator('.belt.aimed')).toHaveCSS('opacity', '1')
  // The keyboard shows a piece as well.
  await page.mouse.move(1, 1)
  await expect(drawing.locator('.aimed')).toHaveCount(0)
  await place(page, belt).focus()
  await page.keyboard.press('ArrowRight')
  await expect(drawing.locator('.legs.aimed')).toHaveCSS('opacity', '1')
  await expect(drawing.locator('.belt')).toHaveCSS('opacity', '0')
  // With gear in hand, every place that takes it is lit.
  await pick(page, 'Emberhand').click()
  await expect(place(page, secondary)).toHaveClass(/open/)
  await expect(drawing.locator('.tie.aimed')).not.toHaveCount(0)
})

test('Equipment takes a press on the body like one on the place', async ({ page }) => {
  await page.goto(url)
  const drawing = page.locator('meridian-screen .mannequin')
  const waist = async () => {
    const box = await drawing.boundingBox()
    if (!box) throw new Error('The figure has no box')
    return [box.x + box.width / 2, box.y + (box.height * 188) / 400] as const
  }
  await page.mouse.move(...(await waist()))
  await expect(drawing.locator('.belt.aimed')).toHaveCSS('opacity', '1')
  await page.mouse.down()
  await page.mouse.up()
  await expect(place(page, belt)).toHaveClass(/filling/)
  await expect(tally(page)).toHaveText('3 of 17 shown')
})

test('Equipment marks only what was just put on', async ({ page }) => {
  await page.goto(url)
  const fresh = page.locator('meridian-screen .piece.fresh')
  await expect(page.locator('meridian-screen .piece.worn')).toHaveCount(5)
  await expect(fresh).toHaveCount(0)
  await pick(page, 'Blue forge').click()
  await place(page, secondary).click()
  await expect(page.locator('meridian-screen .left.worn')).toHaveCount(1)
  // Without motion there is no animation whose end would clear the mark.
  await expect(fresh).toHaveCount(1)
  await expect(fresh).toHaveClass(/left/)
})

test('Equipment shows the figure that the Character page names', async ({ page }) => {
  await page.goto(url)
  const drawing = page.locator('meridian-screen .mannequin')
  await expect(drawing).toHaveClass(/\bman\b/)
  await page.goto('/native-screens.html?view=Character')
  await expect(page.locator('meridian-screen')).toContainText('Female Human')
  await page.goto(url)
  await expect(drawing).toHaveClass(/\bwoman\b/)
  // It stays that way in the next visit too.
  await page.reload()
  await expect(drawing).toHaveClass(/\bwoman\b/)
})

test('Equipment leaves what it cannot know alone while something is in hand', async ({ page }) => {
  await page.goto(url)
  await pick(page, 'Harbor pip').click()
  // The game may put it into the pack or pick up the pack. Only the original page shows which.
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
  // The hand shows the game's refusal until the player's next move.
  await expect(hand(page)).toContainText(`You cannot carry ${name}. It is too heavy.`)
  await expect(page.locator('#flashmsgArea')).toBeHidden()
  await hand(page).getByRole('button', { name: 'Close message' }).click()
  await expect(hand(page)).toContainText('Nothing in hand')
  // The same refusal a second time is shown again.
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
    // Each square stands at the outer edge of its side, and its line starts beside it.
    const crooked = await page
      .locator('meridian-screen .socket:not(.spare)')
      .evaluateAll((sockets) =>
        sockets.flatMap((socket) => {
          const right = socket.classList.contains('mirrored')
          const row = socket.getBoundingClientRect()
          const seat = socket.querySelector('.seat')?.getBoundingClientRect()
          if (!seat) return ['no seat']
          const line = getComputedStyle(socket, '::after')
          const gap = Number.parseFloat(right ? line.right : line.left) - seat.width
          const edge = right ? row.right - seat.right : seat.left - row.left
          return Math.abs(edge) < 1 && gap > 0 ? [] : [`${socket.textContent}: ${edge}, ${gap}`]
        }),
      )
    expect(crooked).toEqual([])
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
  // Picking something up moves nothing either.
  await pick(page, 'Work vest').click()
  await page.mouse.move(1, 1)
  expect(await places()).toEqual(before)
})
