import { expect, type Locator, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

const url = '/native-screens.html?view=Production'

/** Everything on the original page that a press could change. */
const original = (page: Page) =>
  page.evaluate(() => ({
    line: document.querySelector('.prod-status')?.textContent?.trim(),
    answer: document.querySelector('.prod-answer')?.textContent?.trim(),
    queue: [...document.querySelectorAll('.prod-project .prod-name')].map(
      (name) => name.textContent,
    ),
  }))

const waiting = (page: Page, name: string) =>
  page
    .getByRole('list', { name: 'Next in line' })
    .getByRole('button', { name: new RegExp(name, 'u') })
const dock = (page: Page, name: string) => page.getByRole('group', { name, exact: true })
const work = (page: Page) => page.getByRole('region', { name: 'Storm lantern' })

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`Production moves a project through the original page in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(url)
      await expect(page.locator('.production-page')).toBeHidden()
      await expect(work(page)).toContainText('done in 21 h 20 min')
      await audit(page, 'meridian-screen')
      await waiting(page, 'Field pack').click()
      await expect(dock(page, 'Field pack')).toBeInViewport({ ratio: 0.99 })
      await dock(page, 'Field pack').getByRole('button', { name: 'Later' }).click()
      expect(await original(page)).toEqual({
        line: 'In production',
        answer: 'Field pack now comes after Harbor lamp.',
        queue: ['Storm lantern', 'Survey beacon', 'Harbor lamp', 'Field pack', 'Work gauntlet'],
      })
      await expect(dock(page, 'Field pack')).toContainText('Number 3 of 4 in line')
      await audit(page, 'meridian-screen')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    })

test('Production says what it is, how it stands, then who works on it', async ({ page }) => {
  await page.goto(url)
  const words = async (part: Locator) => (await part.innerText()).replaceAll(/\s+/gu, ' ')
  expect(await words(work(page))).toMatch(
    /^Storm lantern 24 units In production done in .* 14 workers Pause production .*Abort production$/u,
  )
  expect(await words(waiting(page, 'Work gauntlet'))).toMatch(
    /Work gauntlet 30 units 196 kg of Ferrite missing .*12 workers, takes 1 day 1 h$/u,
  )
  // The glasses have the same order as the page's list.
  const listed = await page.locator('.prod-store-name').allTextContents()
  await expect(page.locator('.glass-heads p > span')).toHaveText(listed)
})

test('Production leads with the project that stands still and the reason', async ({ page }) => {
  await page.goto(url + '&case=halted')
  const front = page.getByRole('region', { name: 'Harbor lamp' })
  await expect(front).toContainText('Stopped')
  await expect(front).toContainText('needs 480 kg of Ferrite. The facility holds 350 kg.')
  await front.getByRole('button', { name: 'Resume production' }).click()
  // The game refuses the action, so its answer must stay visible and the state must not change.
  await expect(page.getByText("Harbor lamp can't start.").last()).toBeVisible()
  expect((await original(page)).line).toBe('Stopped')
})

test('Production works from the keyboard and returns to where the hand was', async ({ page }) => {
  await page.goto(url)
  await waiting(page, 'Survey beacon').focus()
  await page.keyboard.press('ArrowDown')
  await expect(waiting(page, 'Field pack')).toBeFocused()
  await page.keyboard.press('Alt+ArrowDown')
  await expect(waiting(page, 'Field pack')).toBeFocused()
  expect((await original(page)).queue.indexOf('Field pack')).toBe(3)
  await page.keyboard.press('Enter')
  const later = dock(page, 'Field pack').getByRole('button', { name: 'Later' })
  await expect(dock(page, 'Field pack').getByRole('button', { name: 'Earlier' })).toBeFocused()
  // At the end of the queue one button is disabled and the other one gets the focus.
  await later.press('Enter')
  await expect(later).toBeDisabled()
  await expect(dock(page, 'Field pack').getByRole('button', { name: 'Earlier' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dock(page, 'Field pack')).toHaveCount(0)
  await expect(waiting(page, 'Field pack')).toBeFocused()
})

test('Production answers a wrong amount beside the field and deletes only on request', async ({
  page,
}) => {
  await page.goto(url)
  await waiting(page, 'Field pack').click()
  const panel = dock(page, 'Field pack')
  await panel.getByRole('button', { name: 'Edit' }).click()
  await expect(panel.getByLabel('Quantity', { exact: true })).toBeFocused()
  await panel.getByLabel('Quantity', { exact: true }).fill('90')
  await panel.getByRole('button', { name: 'Save' }).click()
  await expect(panel.getByRole('alert')).toHaveText('Quantity can be 1 to 48')
  await panel.getByLabel('Quantity', { exact: true }).fill('10')
  await expect(panel.getByRole('alert')).toHaveCount(0)
  await panel.getByRole('button', { name: 'Save' }).click()
  await expect(waiting(page, 'Field pack')).toContainText('10 units')
  await panel.getByRole('button', { name: 'Delete' }).click()
  await expect(waiting(page, 'Field pack')).toHaveCount(0)
  await expect(waiting(page, 'Harbor lamp')).toBeFocused()
  expect((await original(page)).queue).toHaveLength(4)
})

test('Production asks before an abort in the words of the page', async ({ page }) => {
  await page.goto(url)
  const abort = work(page).getByRole('button', { name: 'Abort production' })
  await abort.click()
  const question = page.getByRole('alertdialog')
  await expect(question).toContainText('About 26% of the materials come back')
  await expect(question.getByRole('button', { name: 'Keep building' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(question).toHaveCount(0)
  await expect(abort).toBeFocused()
  expect((await original(page)).line).toBe('In production')
  await abort.click()
  await question.getByRole('button', { name: 'Abort production' }).click()
  await expect(question).toHaveCount(0)
  expect((await original(page)).answer).toBe('Production is being aborted.')
})

for (const viewport of [compact, { width: 900, height: 768 }, { width: 1024, height: 768 }])
  test(`a second press never meets the abort of Production at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto(url)
    const abort = work(page).getByRole('button', { name: 'Abort production' })
    await abort.scrollIntoViewIfNeeded()
    const pressed = await abort.boundingBox()
    await abort.click()
    const answer = page.getByRole('alertdialog').getByRole('button', { name: 'Abort production' })
    await expect(answer).toBeVisible()
    const grave = await answer.boundingBox()
    if (!pressed || !grave) throw new Error('A button is not drawn.')
    // The irreversible answer is beside or below the button that was pressed.
    expect(grave.x >= pressed.x + pressed.width || grave.y >= pressed.y + pressed.height).toBe(true)
  })

for (const width of [1024, 1366, 1920])
  test(`the answer of Production covers no key at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 })
    await page.goto(url)
    await waiting(page, 'Field pack').click()
    const line = page.locator('meridian-screen .stores .glass-heads p > span')
    const materials = await line.allTextContents()
    await dock(page, 'Field pack').getByRole('button', { name: 'Later' }).click()
    const answer = page
      .locator('meridian-screen :is(.answer, .dock-answer)')
      .filter({ visible: true })
    await expect(answer).toHaveText('Field pack now comes after Harbor lamp.')
    const [said, keys] = await Promise.all([
      answer.boundingBox(),
      dock(page, 'Field pack')
        .getByRole('button')
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const { left, right, top, bottom } = node.getBoundingClientRect()
            return { left, right, top, bottom }
          }),
        ),
    ])
    if (!said) throw new Error('The answer is missing')
    for (const key of keys)
      expect(
        key.right <= said.x ||
          key.left >= said.x + said.width ||
          key.bottom <= said.y ||
          key.top >= said.y + said.height,
      ).toBe(true)
    // Every material keeps its place after the change.
    await expect(line).toHaveText(materials)
  })

test('Production adds a project and shows what it would take first', async ({ page }) => {
  await page.goto(url)
  const form = page.getByRole('form', { name: 'Add a project' })
  const save = form.getByRole('button', { name: 'Add to queue' })
  // The button is disabled until the fields have a value.
  await expect(save).toBeDisabled()
  await save.scrollIntoViewIfNeeded()
  const resting = await save.boundingBox()
  await form.getByLabel('Datacard').selectOption({ label: 'Rebreather, 9 left' })
  await expect(save).toBeDisabled()
  await form.getByLabel('Quantity', { exact: true }).fill('3')
  await expect(save).toBeEnabled()
  expect(await save.boundingBox()).toEqual(resting)
  await expect(page.locator('.glass-left').first()).toContainText('71')
  await save.click()
  await expect(waiting(page, 'Rebreather')).toBeVisible()
  expect((await original(page)).queue.at(-1)).toBe('Rebreather')
})

test('Production says which material the page does not list and claims no shortage', async ({
  page,
}) => {
  await page.goto(url + '&case=unlisted')
  const open = waiting(page, 'Harbor lamp')
  await expect(open).toContainText('Copper not listed')
  await expect(open).not.toContainText('missing')
  await expect(page.locator('meridian-screen .line-word.unlisted')).toContainText('Copper')
  await audit(page, 'meridian-screen')
})

test('the original Production page is one press away and an unknown one stays as it is', async ({
  page,
}) => {
  await page.goto(url)
  const toggle = page.getByRole('button', { name: 'Original page' })
  await toggle.click()
  await expect(page.locator('.production-page')).toBeVisible()
  await expect(waiting(page, 'Field pack')).toHaveCount(0)
  await toggle.click()
  await expect(page.locator('.production-page')).toBeHidden()
  await page.goto('/native-items.html?view=Production')
  await expect(page.locator('meridian-stations, meridian-bridge').first()).toBeAttached()
  await expect(page.locator('meridian-screen')).toHaveCount(0)
})

test('Production controls stay in place in every state', async ({ page }) => {
  await page.goto(url)
  await waiting(page, 'Field pack').click()
  const places = () =>
    page.locator('meridian-screen button').evaluateAll((nodes) =>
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
  await touch(waiting(page, 'Survey beacon'))
  await touch(work(page).getByRole('button', { name: 'Pause production' }))
  await touch(dock(page, 'Field pack').getByRole('button', { name: 'Later' }))
  await touch(dock(page, 'Field pack').getByRole('button', { name: 'Delete' }))
})
