import { expect, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

const messages = '/native-screens.html?view=Messages'
const events = '/native-screens.html?view=Events'

const row = (page: Page, words: RegExp) =>
  page.getByRole('region', { name: 'Message list' }).getByRole('button', { name: words })
const letter = (page: Page, name: string) =>
  page.getByRole('article', { name: `Message from ${name}`, exact: true })
const original = (page: Page) => page.locator('.messages-panel, #events_panel')
const bubbles = (page: Page) => page.locator('.messagebubble')
/** How many requests the original page would have sent. */
const asked = (page: Page) =>
  page.locator('.horizontal-menu[data-asked]').getAttribute('data-asked')
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`Messages and Events are readable in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(messages)
      await expect(original(page)).toBeHidden()
      await expect(row(page, /^Ada Renn\W+11:22/)).toBeVisible()
      await audit(page, 'meridian-screen')
      await row(page, /^Corvin Ashdale/).click()
      const poster = letter(page, 'Corvin Ashdale')
      await expect(poster).toContainText('We carry grain, glass and people')
      await expect(poster.getByRole('link', { name: 'Reply' })).toBeInViewport()
      await audit(page, 'meridian-screen')
      expect(await sideways(page)).toBeLessThanOrEqual(0)

      await page.goto(events)
      await expect(original(page)).toBeHidden()
      await expect(page.getByText('3 new since Day 32, 9:46')).toBeVisible()
      await audit(page, 'meridian-screen')
      expect(await sideways(page)).toBeLessThanOrEqual(0)
    })

test('a decorated letter shows its words, and its original is one press away', async ({ page }) => {
  await page.goto(messages)
  await row(page, /^Corvin Ashdale/).click()
  const poster = letter(page, 'Corvin Ashdale')
  await expect(poster.getByRole('heading', { name: 'WHAT WE OFFER' })).toBeVisible()
  await expect(poster).toContainText('2 pictures')
  await expect(poster.locator('.letter-text').locator('img, table, [style]')).toHaveCount(0)
  const away = poster.getByRole('link', { name: 'SIGN ON NOW' })
  await expect(away).toHaveAttribute('href', 'https://trust.example.org/join')
  await expect(away.locator('xpath=following-sibling::small[1]')).toHaveText('trust.example.org')
  await poster.getByRole('button', { name: 'Original letter' }).click()
  await expect(bubbles(page).nth(1)).toBeInViewport()
  const toggle = page.getByRole('button', { name: 'Original page' })
  await expect(toggle).toBeFocused()
  await toggle.click()
  await expect(original(page)).toBeHidden()
  await expect(poster).toBeVisible()
  await row(page, /^Pell Outfitters.*No words, see the original$/).click()
  await expect(letter(page, 'Pell Outfitters')).toContainText('no words, only pictures')
})

test('Reply and View History stay the links of the page', async ({ page }) => {
  await page.goto(messages)
  const ada = letter(page, 'Ada Renn')
  await expect(ada.getByRole('link', { name: 'Ada Renn' })).toHaveAttribute('href', /view=Profile/)
  await expect(ada.getByRole('link', { name: 'View History' })).toHaveAttribute(
    'href',
    /hide_dialog=true/,
  )
  await row(page, /^Harbormaster Lune/).click()
  const guide = letter(page, 'Harbormaster Lune')
  await expect(guide).toContainText('Quest NPC')
  await expect(guide.getByRole('link')).toHaveCount(0)
  await row(page, /^Ada Renn\W+11:22/).click()
  await ada.getByRole('link', { name: 'Reply' }).click()
  await expect(page).toHaveURL(/mode=dialog&tHand=Ada/)
  // Meridian has no screen for writing, so the page of the game stays.
  await expect(page.locator('.messages-panel textarea')).toBeVisible()
})

test('Delete presses the original once and the next letter is safe from a second press', async ({
  page,
}) => {
  await page.goto(messages)
  await expect(bubbles(page)).toHaveCount(8)
  await row(page, /^Tomas Vey/).click()
  const erase = page.getByRole('button', { name: 'Delete' })
  await erase.dblclick()
  await expect(bubbles(page)).toHaveCount(7)
  await erase.click()
  await expect(letter(page, 'Ilse Marrow')).toBeVisible()
  await expect(bubbles(page)).toHaveCount(7)
  await expect(page.getByRole('status').filter({ hasText: 'Tomas Vey is gone' })).toHaveCount(1)
})

test('the row of the next letter has the focus after Delete', async ({ page }) => {
  await page.goto(messages)
  await page.getByRole('button', { name: 'Delete' }).press('Enter')
  await expect(row(page, /^Corvin Ashdale/)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(bubbles(page)).toHaveCount(7)
})

test('Messages works from the keyboard', async ({ page }) => {
  await page.goto(messages)
  await row(page, /^Ada Renn\W+11:22/).focus()
  await page.keyboard.press('ArrowDown')
  await expect(row(page, /^Corvin Ashdale/)).toBeFocused()
  await expect(letter(page, 'Corvin Ashdale')).toBeVisible()
  await page.keyboard.press('j')
  await expect(letter(page, 'Tomas Vey')).toBeVisible()
  await page.keyboard.press('k')
  await expect(letter(page, 'Corvin Ashdale')).toBeVisible()
  const field = page.getByRole('textbox', { name: 'Find in these messages' })
  await field.fill('jars')
  await expect(page.getByText('No message here has these words.')).toBeVisible()
  await field.fill('survey charts')
  await expect(page.getByText('1 of 8')).toBeVisible()
  await expect(row(page, /^Ilse Marrow/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(field).toHaveValue('')
})

test('a narrow window shows the list or the letter and keeps the place', async ({ page }) => {
  await page.setViewportSize(compact)
  await page.goto(`${messages}&case=dense`)
  const wide = row(page, /^Wilhelmina Castellane/)
  await wide.scrollIntoViewIfNeeded()
  const top = await page.evaluate(() => scrollY)
  expect(top).toBeGreaterThan(0)
  await wide.click()
  const open = letter(page, 'Wilhelmina Castellane-Overbeek of the Western Basin Survey')
  await expect(open).toBeFocused()
  await expect(wide).toBeHidden()
  await expect(open.getByRole('link', { name: 'Reply' })).toBeInViewport()
  expect(await sideways(page)).toBeLessThanOrEqual(0)
  await open.getByRole('button', { name: 'Older' }).click()
  await expect(letter(page, 'Tomas Vey')).toBeVisible()
  await page.getByRole('button', { name: 'Newer' }).click()
  await open.getByRole('button', { name: 'Messages' }).click()
  await expect(wide).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(top)
})

test('Combat Events links to its reports and to the places of a fight', async ({ page }) => {
  await page.goto(events + '&mode=combat')
  await expect(original(page)).toBeHidden()
  const forms = page.locator('meridian-screen').getByRole('navigation', { name: 'Form' })
  await expect(forms.getByRole('link', { name: 'Events' })).toHaveAttribute('aria-current', 'page')
  await expect(forms.getByRole('link', { name: 'Reports' })).toHaveAttribute('href', /mode=combat/)
  await audit(page, 'meridian-screen')
})

test('Events tells what is new and never changes the words of the game', async ({ page }) => {
  await page.goto(events)
  const lists = page.getByRole('navigation', { name: 'Event lists' })
  await expect(lists.getByRole('link', { name: 'Personal' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(lists.getByRole('link', { name: 'Faction 12' })).toHaveAttribute(
    'href',
    /mode=factions/,
  )
  const lines = page.getByRole('region', { name: 'List' })
  await expect(lines.locator('.event.fresh')).toHaveCount(3)
  await expect(lines.getByText('Before your last visit, Day 32, 9:46')).toBeVisible()
  await expect(lines.getByRole('link', { name: 'Kestrel Yard' })).toBeVisible()
  const said = await lines
    .locator('.event')
    .first()
    .evaluate((line) =>
      ['.event-phrase', '.event-words']
        .map((part) => line.querySelector(part)?.textContent.trim())
        .join(' '),
    )
  const words = await page.locator('.eventmsg .eventtext').first().textContent()
  expect(said).toBe(words?.trim())
  // Only a screen reader gets the words around the amount. The title has the whole sentence.
  const phrase = lines.locator('.event-phrase').first()
  await expect(phrase).toHaveAttribute('title', words?.trim() ?? '')
  await expect(phrase.locator('.spoken')).toHaveText(['You gained', 'with the following message:'])
  const widths = await phrase
    .locator('.spoken')
    .evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().width))
  expect(widths).toEqual([1, 1])
  await page.goto(`${events}&case=read`)
  await expect(page.getByText('Nothing new since Day 32, 12:40')).toBeVisible()
  await page.goto(`${events}&case=empty`)
  await expect(page.getByText('No events in this list.')).toBeVisible()
  await expect(page.getByText('Nothing new')).toHaveCount(0)
})

test('the period, the filter and the range each ask the game once', async ({ page }) => {
  await page.goto(events)
  const day = page.getByRole('button', { name: 'Last Day' })
  await day.click()
  await expect(day).toHaveAttribute('aria-pressed', 'true')
  expect(await asked(page)).toBe('1')
  // Pressing the chosen period again asks for nothing.
  await day.click()
  expect(await asked(page)).toBe('1')
  await page
    .locator('meridian-screen')
    .getByRole('combobox', { name: 'Filter' })
    .selectOption('NPC')
  await expect(page.getByRole('region', { name: 'List' }).locator('.event')).toHaveCount(1)
  expect(await asked(page)).toBe('2')
  await page.getByRole('textbox', { name: 'From' }).fill('20')
  await page.getByRole('textbox', { name: 'From' }).press('Enter')
  await expect.poll(() => asked(page)).toBe('3')
  await expect(page.locator('form[data-asked]')).toHaveAttribute('data-asked', '20-50')
  await page.goto(`${events}&case=dense`)
  await expect(page.getByRole('link', { name: 'Next Page' })).toHaveAttribute('href', /min=51/)
})

for (const [name, url] of [
  ['Messages', messages],
  ['Events', events],
] as const)
  test(`the original ${name} page is one press away and an unknown one stays as it is`, async ({
    page,
  }) => {
    await page.goto(url)
    const toggle = page.getByRole('button', { name: 'Original page' })
    await toggle.click()
    await expect(original(page)).toBeVisible()
    await toggle.click()
    await expect(original(page)).toBeHidden()
    await page.goto(`/native-items.html?view=${name}`)
    await expect(page.locator('meridian-shell, meridian-stations').first()).toBeAttached()
    await expect(page.locator('meridian-screen')).toHaveCount(0)
  })

test('nothing moves under the hand', async ({ page }) => {
  await page.goto(`${messages}&case=dense`)
  const list = page.locator('meridian-screen .mail-rows')
  await list.evaluate((box) => box.scrollTo({ top: 600 }))
  const third = row(page, /^Joss Harrow/).nth(1)
  await third.scrollIntoViewIfNeeded()
  const before = await third.boundingBox()
  await third.hover()
  await page.mouse.down()
  expect(await third.boundingBox()).toEqual(before)
  await page.mouse.up()
  await expect(letter(page, 'Joss Harrow')).toBeVisible()
  expect(await third.boundingBox()).toEqual(before)
  const erase = page.getByRole('button', { name: 'Delete' })
  const place = await erase.boundingBox()
  await erase.hover()
  expect(await erase.boundingBox()).toEqual(place)
})
