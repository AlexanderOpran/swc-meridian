import { expect, type Page } from '@playwright/test'
import {
  button,
  chooseStatus,
  compact,
  filterBy,
  infotext,
  openFilter,
  rename,
  row,
  select,
  tally,
  test,
} from './fixture'

// Places and keys that players learn by heart. Change these promises only on purpose.

const gear = 'tr.inventory_entity_row'

async function open(page: Page) {
  await page.goto('/native-items.html')
  await expect(button(page, 'Inspect Deepwell')).toBeVisible()
  // The plan measures its cards again after the typeface has loaded.
  await page.evaluate(async () => {
    await document.fonts.load('600 15px "Meridian Inter"')
    await document.fonts.ready
  })
  let before = ['']
  await expect(async () => {
    const now = await spots(page)
    const still = now.join() === before.join()
    before = now
    expect(still).toBe(true)
  }).toPass({ intervals: [120] })
}

/** Every item with its box, rounded to whole pixels. */
function spots(page: Page) {
  return page.locator(gear).evaluateAll((rows) =>
    rows.map((row) => {
      const { x, y, width, height } = row.getBoundingClientRect()
      const name = row.getAttribute('data-name')
      return [name, ...[x, y + scrollY, width, height].map(Math.round)].join(' ')
    }),
  )
}

/** Where the check, Inspect and Edit of one card sit on the page. */
function keyholes(card: Element) {
  return [...card.querySelectorAll('input[type="checkbox"], button[data-meridian-owned]')].map(
    (key) => {
      const { x, y, width, height } = key.getBoundingClientRect()
      return [x, y + scrollY, width, height].map(Math.round)
    },
  )
}

const windows = [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }, compact]

for (const viewport of windows)
  test(`every theme keeps every item in the same spot at ${viewport.width}px`, async ({
    page,
    extension,
  }) => {
    await page.setViewportSize(viewport)
    await open(page)
    const [plan, list] = [button(page, 'By location'), button(page, 'List')]
    const nightwatch = { plan: await spots(page), list: [''] }
    await list.click()
    nightwatch.list = await spots(page)
    await plan.click()
    expect(nightwatch.plan).toHaveLength(15)
    const daywatch = await extension.theme('Daywatch', page)
    await expect(page.locator('html')).toHaveAttribute('data-meridian-theme', 'daywatch')
    await expect.poll(() => spots(page)).toEqual(nightwatch.plan)
    await list.click()
    await expect.poll(() => spots(page)).toEqual(nightwatch.list)
    await daywatch.close()
    const eclipse = await extension.theme('Eclipse', page)
    await expect(page.locator('html')).toHaveAttribute('data-meridian-theme', 'eclipse')
    await expect.poll(() => spots(page)).toEqual(nightwatch.list)
    await plan.click()
    await expect.poll(() => spots(page)).toEqual(nightwatch.plan)
    await eclipse.close()
  })

test('the page opens in the layout that the player used last', async ({ page, extension }) => {
  await open(page)
  await button(page, 'List').click()
  await page.reload()
  await expect(button(page, 'List')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-meridian-bays]')).toHaveCount(0)
  const settings = await extension.theme('Eclipse', page)
  await expect(page.locator('html')).toHaveAttribute('data-meridian-theme', 'eclipse')
  await expect(button(page, 'List')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'By location').click()
  await page.reload()
  await expect(button(page, 'By location')).toHaveAttribute('aria-pressed', 'true')
  await settings.close()
})

test('a filter thins out the places and leaves them where they are', async ({ page }) => {
  await open(page)
  const places = page.locator('h2[data-meridian-bay]')
  const positions = () =>
    places.evaluateAll((all) =>
      all.map((place) => [place.textContent, Math.round(place.getBoundingClientRect().left)]),
    )
  const names = async () =>
    (await positions()).map(([name]) => /^\D+?(?= ?\d| item)/.exec(String(name))?.[0])
  const before = await names()
  await filterBy(page, 'Needs attention')
  await expect(page.locator(gear)).toHaveCount(4)
  // Aster Vale holds no gear with a warning. The others keep their order.
  const after = await names()
  expect(after).toEqual(before.filter((name) => after.includes(name)))
  await filterBy(page, 'All items')
  await expect(page.locator(gear)).toHaveCount(15)
  expect(await names()).toEqual(before)
})

test('a focused check is never under the dock or under a heading', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 600 })
  await open(page)
  await select(page, 'Northline 4').check()
  await expect(tally(page, '1 selected')).toBeVisible()
  const covered = () =>
    page.evaluate(() => {
      const check = document.activeElement
      const box = check?.getBoundingClientRect()
      if (!box || !(check instanceof HTMLInputElement)) return 'no check has the focus'
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      return top === check ? '' : `${check.ariaLabel} is under ${top?.tagName}`
    })
  /** Each step waits for the one before it. */
  async function step(key: string, left: number): Promise<string[]> {
    if (!left) return []
    await page.keyboard.press(key)
    const found = await covered()
    return [...(found ? [found] : []), ...(await step(key, left - 1))]
  }
  expect(await step('ArrowDown', 6)).toEqual([])
  expect(await step('ArrowUp', 6)).toEqual([])
})

test('the page never reports a layout loop while it is resized', async ({ page }) => {
  await page.addInitScript(() => {
    addEventListener('error', (event) => {
      document.documentElement.dataset.loops = event.message
    })
  })
  await open(page)
  await select(page, 'Deepwell').check()
  await button(page, 'Inspect Beacon reserve').click()
  async function fit([width, ...rest]: number[]): Promise<void> {
    if (!width) return
    await page.setViewportSize({ width, height: 700 })
    await page.evaluate(
      () =>
        new Promise((done) => {
          requestAnimationFrame(() => requestAnimationFrame(done))
        }),
    )
    await fit(rest)
  }
  await fit([1500, 1180, 990, 970, 760, 610, 590, 390, 1366])
  await expect(page.locator('html')).not.toHaveAttribute('data-loops')
})

test('Enter that confirms a character does not open a match', async ({ page }) => {
  await open(page)
  const find = page.getByRole('searchbox', { name: 'Find an item' })
  await find.fill('deep')
  const enter = (composing: boolean) =>
    find.evaluate((field, isComposing) => {
      field.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true, isComposing }),
      )
    }, composing)
  const details = page.getByRole('dialog', { name: 'Item details' })
  await enter(true)
  await expect(details).toHaveCount(0)
  await enter(false)
  await expect(details.getByRole('heading')).toHaveText('Deepwell')
})

test('one Escape brings a mouse player back from another place', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 620 })
  await open(page)
  await button(page, 'Inspect Northline 4').click()
  const details = page.getByRole('dialog', { name: 'Item details' })
  await expect(details).toBeVisible()
  const top = () =>
    button(page, 'Inspect Northline 4').evaluate((node) => node.getBoundingClientRect().top)
  const before = await top()
  await page.getByRole('button', { name: /^Jump to location/ }).click()
  await page
    .getByRole('dialog', { name: 'Jump to location' })
    .getByRole('button', { name: /^Silver Thread/ })
    .click()
  await expect(button(page, 'Return to Northline 4')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Inspect Northline 4')).toBeFocused()
  await expect(details).toHaveCount(0)
  await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThan(2)
})

test('a search marks its words in the game’s own text and names the place', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await open(page)
  // The game's hidden lines carry the mark as well, so count only visible ones.
  const marked = () =>
    page.evaluate(() =>
      [...(CSS.highlights.get('meridian-found') ?? [])]
        .map(({ startContainer }) => startContainer.parentElement)
        .filter((words) => words?.checkVisibility({ visibilityProperty: true }))
        .map((words) => words?.closest('tr')?.getAttribute('data-name'))
        .toSorted((a, b) => String(a).localeCompare(String(b))),
    )
  const words = await page.locator(gear).allInnerTexts()
  await page.getByRole('searchbox', { name: 'Find an item' }).fill('engineering')
  const hits = await page.locator(gear).evaluateAll((rows) =>
    rows.flatMap((item) => {
      const [, , facts, place] = item.querySelectorAll(':scope > td')
      const where = place?.querySelector('[data-meridian-part="place"]')
      return facts?.textContent?.includes('Engineering')
        ? [{ name: item.getAttribute('data-name'), place: where?.textContent }]
        : []
    }),
  )
  const places = hits.map(({ place }) => place)
  expect(new Set(places).size).toBeGreaterThan(1)
  // The order of the marks doesn't matter, only which words have one.
  await expect
    .poll(marked)
    .toEqual(hits.map(({ name }) => name).toSorted((a, b) => String(a).localeCompare(String(b))))
  const answer = page.getByRole('status').filter({ hasText: 'Ember Quay' })
  const counts = [...new Set(places)].map(
    (place) => `${String(place)} ${places.filter((other) => other === place).length}`,
  )
  const said = await answer.innerText()
  expect(counts.filter((count) => !said.includes(count))).toEqual([])
  // The mark is a CSS highlight, so no element is added or replaced.
  expect(await page.locator(gear).allInnerTexts()).toEqual(words)
  await page.keyboard.press('Escape')
  await expect.poll(marked).toEqual([])
})

test('on a phone the way back is a strip that never hides a control for good', async ({ page }) => {
  await page.setViewportSize(compact)
  await open(page)
  await select(page, 'Northline 4').check()
  await page.getByRole('button', { name: /^Jump to location/ }).click()
  await page
    .getByRole('dialog', { name: 'Jump to location' })
    .getByRole('button', { name: /^Silver Thread/ })
    .click()
  const back = page.getByRole('button', { name: /^Return to / })
  await expect(back).toBeVisible()
  const strip = await back.evaluate((node) => {
    const box = node.parentElement?.getBoundingClientRect()
    return box ? [Math.round(box.left), Math.round(box.right)] : []
  })
  expect(strip).toEqual([0, compact.width])
  // The strip could cover the last card. At the end of the page it must not.
  const covered = await page.locator(gear).evaluateAll((rows) => {
    scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
    const low = (item: Element) => item.getBoundingClientRect().bottom
    const last = [...rows].sort((a, b) => low(b) - low(a))[0]
    const controls = [...(last?.querySelectorAll('a, input, button') ?? [])].filter((control) =>
      control.checkVisibility(),
    )
    if (controls.length < 5) return ['A control of the last card is missing']
    return controls.flatMap((control) => {
      const { x, y, width, height } = control.getBoundingClientRect()
      const top = document.elementFromPoint(x + width / 2, y + height / 2)
      return top === control || control.contains(top) ? [] : [control.outerHTML.slice(0, 80)]
    })
  })
  expect(covered).toEqual([])
})

test('facts that do not fit scroll with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 300 })
  await open(page)
  await button(page, 'Inspect Beacon reserve').click()
  const facts = page.getByRole('group', { name: 'Facts' })
  await expect(facts).toBeVisible()
  await facts.focus()
  await page.keyboard.press('End')
  await expect.poll(() => facts.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
  await page.keyboard.press('Escape')
  await expect(button(page, 'Inspect Beacon reserve')).toBeFocused()
})

for (const viewport of [{ width: 1366, height: 768 }, compact])
  test(`a rename opens on its own card and moves nothing at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await open(page)
    const key = button(page, 'Edit Deepwell')
    async function edit(layout: 'plan' | 'list') {
      const before = await spots(page)
      const keys = await row(page, 'Deepwell').evaluate(keyholes)
      const field = await rename(page, 'Deepwell')
      await expect(field).toBeFocused()
      expect(await spots(page)).toEqual(before)
      expect(await row(page, 'Deepwell').evaluate(keyholes)).toEqual(keys)
      // The field lies on the card, on one line, and so do the other two lines to write. A row of
      // the list is too low for all three, so there they reach over the rows below it.
      await expect(field).toBeInViewport({ ratio: 1 })
      const [frame, line] = await Promise.all([
        row(page, 'Deepwell').boundingBox(),
        field.boundingBox(),
      ])
      if (!frame || !line) throw new Error('Missing editor')
      expect(line.height).toBeLessThanOrEqual(46)
      expect(line.x).toBeGreaterThanOrEqual(frame.x)
      expect(line.x + line.width).toBeLessThanOrEqual(frame.x + frame.width)
      expect(line.y).toBeLessThanOrEqual(frame.y + frame.height)
      if (layout === 'plan')
        expect(line.y + line.height).toBeLessThanOrEqual(frame.y + frame.height)
      const onTop = await field.evaluate((node) => {
        const { x, y, width, height } = node.getBoundingClientRect()
        return document.elementFromPoint(x + width / 2, y + height / 2) === node
      })
      expect(onTop).toBe(true)
      // The first Escape closes the editor, the second the lines. Focus returns to the key.
      await page.keyboard.press('Escape')
      await expect(field).toHaveCount(0)
      await expect(key).toHaveAttribute('aria-expanded', 'true')
      await expect(row(page, 'Deepwell').getByRole('button', { name: 'Engineering' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(key).toHaveAttribute('aria-expanded', 'false')
      await expect(key).toBeFocused()
      expect(await spots(page)).toEqual(before)
    }
    await edit('plan')
    await button(page, 'List').click()
    await edit('list')
  })

for (const viewport of [{ width: 683, height: 384 }, compact])
  test(`the game’s controls unfold above a key that stays in place at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await open(page)
    await select(page, 'Northline 4').check()
    const key = page.getByRole('button', { name: 'Actions', exact: true })
    const action = page.locator('#eActionType')
    await expect(key).toHaveAttribute('aria-expanded', 'false')
    const rest = await key.boundingBox()
    const list = await spots(page)
    await key.click()
    await expect(key).toHaveAttribute('aria-expanded', 'true')
    await expect(action).toBeInViewport({ ratio: 1 })
    await expect(action).toBeFocused()
    expect(await key.boundingBox()).toEqual(rest)
    // The field of an action also fits above the key.
    await expect(await infotext(page)).toBeInViewport({ ratio: 1 })
    await expect(button(page, 'Process')).toBeInViewport({ ratio: 1 })
    expect(await key.boundingBox()).toEqual(rest)
    expect(await spots(page)).toEqual(list)
    await page.keyboard.press('Escape')
    await expect(key).toHaveAttribute('aria-expanded', 'false')
    await expect(key).toBeFocused()
    expect(await key.boundingBox()).toEqual(rest)
    // The item that opened the tray is still checked.
    await expect(select(page, 'Northline 4')).toBeChecked()
  })

test('fields in use stay open when the window gets shorter around them', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 600 })
  await open(page)
  await select(page, 'Northline 4').check()
  const key = page.getByRole('button', { name: 'Actions', exact: true })
  const note = await infotext(page)
  await expect(key).toHaveCount(0)
  await note.fill('Survey reserve')
  await page.setViewportSize({ width: 1000, height: 420 })
  // The window is too low for the controls, so they fold behind a key. They stay open at first.
  await expect(key).toHaveAttribute('aria-expanded', 'true')
  await expect(note).toBeFocused()
  await expect(note).toBeInViewport({ ratio: 1 })
  await expect(note).toHaveValue('Survey reserve')
  await key.click()
  await expect(key).toHaveAttribute('aria-expanded', 'false')
  await expect(note).toHaveValue('Survey reserve')
})

test('a checked item leaves the dock through its own check and nothing else moves', async ({
  page,
}) => {
  // With enough room every token has its name and its own cross.
  await page.setViewportSize({ width: 1920, height: 1080 })
  await open(page)
  await select(page, 'Northline 4').check()
  await select(page, 'Deepwell').check()
  await select(page, 'Hearthlight').check()
  const before = await spots(page)
  await button(page, 'Deselect Deepwell').click()
  await expect(select(page, 'Deepwell')).not.toBeChecked()
  await expect(select(page, 'Northline 4')).toBeChecked()
  await expect(select(page, 'Hearthlight')).toBeChecked()
  await expect(tally(page, '2 selected')).toBeVisible()
  // Focus moves to the next token.
  await expect(button(page, 'Deselect Hearthlight')).toBeFocused()
  expect(await spots(page)).toEqual(before)
})

test('a filtered list says so and the same key opens the filter', async ({ page }) => {
  await open(page)
  const lit = page.getByRole('button', { name: /^Filter: / })
  await expect(lit).toHaveCount(0)
  await filterBy(page, 'Ready')
  await expect(lit).toHaveAccessibleName('Filter: Ready')
  await lit.click()
  const panel = page.locator('#divFilter')
  await expect(panel).toBeInViewport({ ratio: 1 })
  await chooseStatus(panel, 'All items')
  await panel.getByRole('button', { name: 'Filter', exact: true }).click()
  await expect(lit).toHaveCount(0)
})

test('a phone shows the whole filter panel, with its way out', async ({ page }) => {
  await page.setViewportSize(compact)
  await open(page)
  const panel = await openFilter(page)
  await expect(panel).toBeInViewport({ ratio: 1 })
  await chooseStatus(panel, 'Ready')
  await panel.getByRole('button', { name: 'Cancel' }).click()
  await expect(panel).toBeHidden()
  // The panel narrows nothing before its own button is pressed.
  await expect(page.locator(gear)).toHaveCount(15)
})

test('a wide comparison shows that it goes on', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await open(page)
  await select(page, 'Northline 4').check()
  await select(page, 'Deepwell').check()
  await select(page, 'Hearthlight').check()
  await select(page, 'Beacon reserve').check()
  await select(page, 'Gannet').check()
  await select(page, 'Dawn relay').check()
  await button(page, 'Compare 6 items').click()
  const sheet = page.getByRole('dialog', { name: 'Comparing 6 items' })
  const shares = await sheet.getByRole('columnheader').evaluateAll((heads) => {
    const edge = heads[0]?.closest('.comparison-scroll')?.getBoundingClientRect().right ?? 0
    return heads.map((head) => {
      const { left, width } = head.getBoundingClientRect()
      return Math.min(1, Math.max(0, (edge - left) / width))
    })
  })
  const cut = shares.filter((share) => share > 0.02 && share < 0.98)
  expect(cut).toHaveLength(1)
  expect(cut[0]).toBeGreaterThan(0.3)
  expect(cut[0]).toBeLessThan(0.7)
})

test('a reading covers the heading next door and points back at its card', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await button(page, 'Inspect Deepwell').click()
  const detail = page.getByRole('dialog', { name: 'Item details' })
  await expect(detail).toBeVisible()
  const at = await detail.evaluate((node) => {
    const row = document.querySelector('tr.inventory_entity_row[data-name="Deepwell"]')
    const card = row?.getBoundingClientRect()
    const reading = node.getBoundingClientRect()
    const place = [...document.querySelectorAll('h2[data-meridian-bay]')]
      .map((heading) => heading.getBoundingClientRect())
      .find((heading) => heading.left < reading.right && heading.right > reading.left + 1)
    const point = parseFloat(getComputedStyle(node).getPropertyValue('--m-point-y'))
    return { card, reading, place, point }
  })
  expect(at.reading.top).toBeLessThanOrEqual(at.place?.top ?? 0)
  expect(at.point).toBeGreaterThan(at.card?.top ?? Infinity)
  expect(at.point).toBeLessThan(at.card?.bottom ?? 0)
})
