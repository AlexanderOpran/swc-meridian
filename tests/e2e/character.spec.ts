import { expect, type Page } from '@playwright/test'
import { audit, compact, test } from './fixture'

const url = '/native-screens.html?view=Character'

const skill = (page: Page, name: string) =>
  page
    .getByRole('region', { name: 'Skills', exact: true })
    .getByRole('button', { name: new RegExp('^' + name) })
const reading = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true })
const question = (page: Page) => page.getByRole('alertdialog', { name: 'Assign Skill Points' })
const original = (page: Page) => page.locator('table.character')

for (const theme of ['Nightwatch', 'Daywatch', 'Eclipse'])
  for (const viewport of [{ width: 1366, height: 768 }, compact])
    test(`Character reads as one sheet in ${theme} at ${viewport.width}px`, async ({
      page,
      extension,
    }) => {
      await extension.theme(theme, page)
      await page.setViewportSize(viewport)
      await page.goto(url)
      await expect(page.getByRole('heading', { name: 'Ilen Marsh' })).toBeVisible()
      // The menu, the head and the skills of the original all step back together.
      await expect(original(page)).toBeHidden()
      await expect(
        page.locator('.horizontal-menu, .skillBlock').filter({ visible: true }),
      ).toHaveCount(0)
      await expect(page.getByRole('progressbar', { name: 'Experience' })).toHaveAttribute(
        'aria-valuetext',
        '5,600 XP To Level 8',
      )
      await expect(page.getByRole('meter', { name: 'Health' })).toHaveAttribute(
        'aria-valuetext',
        '160 of 160 HP',
      )
      await audit(page, 'meridian-screen')

      await skill(page, 'Perception').click()
      await expect(reading(page, 'Perception')).toContainText('Social Level 2')
      await expect(reading(page, 'Perception')).toContainText('plus one for each level')
      await expect(reading(page, 'Perception')).toBeInViewport({ ratio: 0.99 })
      await expect(skill(page, 'Perception')).toBeInViewport({ ratio: 0.99 })
      await audit(page, 'meridian-screen')
      await page.getByRole('button', { name: 'Close Perception' }).click()
      await expect(reading(page, 'Perception')).toHaveCount(0)
      await expect(skill(page, 'Perception')).toBeFocused()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    })

test('Assign presses the link of the game once, and the game asks', async ({ page }) => {
  await page.goto(url)
  await page.evaluate(() => {
    document.querySelector('.ui-confirmed')?.addEventListener('click', () => {
      document.documentElement.dataset.pressed =
        (document.documentElement.dataset.pressed ?? '') + '1'
    })
  })
  await page.getByRole('button', { name: 'Assign Skill Points' }).click()
  await expect(question(page)).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-pressed', '1')
  await expect(page).toHaveURL(new RegExp('view=Character$'))
  await question(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(question(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Ilen Marsh' })).toBeVisible()
})

test('Character without points has nothing to press for them', async ({ page }) => {
  await page.goto(`${url}&case=spent`)
  await expect(page.locator('meridian-screen .purse')).toContainText('Skill Points 0')
  await expect(page.getByRole('button', { name: 'Assign Skill Points' })).toHaveCount(0)
})

test('Character works from the keyboard and returns to the skill', async ({ page }) => {
  await page.goto(url)
  await skill(page, 'Strength').focus()
  await page.keyboard.press('ArrowDown')
  await expect(skill(page, 'Dexterity')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(skill(page, 'Diplomacy/Trading')).toBeFocused()
  // The focus alone already shows what the skill does.
  await expect(page.getByRole('tooltip', { name: 'Diplomacy/Trading' })).toBeVisible()
  await page.keyboard.press('End')
  await expect(skill(page, 'Heavy Weapons')).toBeFocused()
  await page.keyboard.press('Home')
  await page.keyboard.press('Enter')
  await expect(reading(page, 'Strength')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Close Strength' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(reading(page, 'Strength')).toHaveCount(0)
  await expect(skill(page, 'Strength')).toBeFocused()
})

test('a pointer that rests on a skill reads it, and a press keeps the reading', async ({
  page,
}) => {
  await page.goto(url)
  // A preview answers a hand that moves, never a page that arrives under it.
  await page.mouse.move(1, 1)
  await skill(page, 'Dodge').hover()
  await expect(page.getByRole('tooltip', { name: 'Dodge' })).toBeVisible()
  await skill(page, 'Dodge').click()
  await skill(page, 'Vehicle Combat').hover()
  await expect(reading(page, 'Dodge')).toBeVisible()
  await skill(page, 'Vehicle Combat').click()
  await expect(reading(page, 'Vehicle Combat')).toBeVisible()
  await expect(reading(page, 'Dodge')).toHaveCount(0)
  await skill(page, 'Vehicle Combat').click()
  await expect(reading(page, 'Vehicle Combat')).toHaveCount(0)
})

/** Every part starts below or beside the one before it, on the screen as in the document. */
async function inOrder(page: Page, parts: readonly string[]) {
  const found = await page.locator('meridian-screen .character').evaluate((root, selectors) => {
    const nodes = selectors.map((selector) => root.querySelector(selector))
    return nodes.map((part, index) => {
      const before = nodes[index - 1]
      if (!part) return 'missing'
      if (!before) return 'ok'
      const follows = before.compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING
      const [a, b] = [before.getBoundingClientRect(), part.getBoundingClientRect()]
      return follows && (b.top >= a.top || b.left > a.left) ? 'ok' : 'out of order'
    })
  }, parts)
  expect(found).toEqual(parts.map(() => 'ok'))
}

for (const viewport of [{ width: 1366, height: 768 }, compact])
  test(`Character answers who, how far, how well and what next in that order at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto(`${url}&case=hurt`)
    await inOrder(page, [
      '.portrait',
      '.who h2',
      '.rank',
      '.climb',
      '.health',
      '.note',
      '.purse',
      '.sheet',
      '.profile',
      '.elsewhere',
    ])
    await expect(page.locator('meridian-screen .health .warning')).toHaveText('Badly Wounded')
    await expect(page.getByText('You are being treated until Y28 D33 06:20.').last()).toBeVisible()
  })

test('Character shows what was written as words and gives an empty text one line', async ({
  page,
}) => {
  await page.goto(url)
  const profile = page.getByRole('region', { name: 'Profile' })
  await expect(profile).toContainText('Forum Signature is empty.')
  await expect(profile.getByRole('article', { name: 'Description' })).toContainText(
    'She carries a brass sextant <always>.',
  )
  await expect(profile).toContainText('Its pictures and links are on the original page.')
  await expect(profile.locator('img, b')).toHaveCount(0)
  await expect(profile.getByRole('link', { name: 'Edit Profile' })).toBeVisible()
  await expect(
    page.getByText('Reset Skills and Drop Character are on the original page.'),
  ).toBeVisible()
  await page.goto(`${url}&case=new`)
  await expect(profile).toContainText('Biography, Description and Forum Signature are empty.')
  await expect(profile.getByRole('article')).toHaveCount(0)
})

test('a long text opens in place and its key stays under the hand', async ({ page }) => {
  await page.goto(`${url}&case=long`)
  const biography = page.getByRole('article', { name: 'Biography' })
  const key = biography.getByRole('button')
  await key.scrollIntoViewIfNeeded()
  const [closed, place] = [await biography.boundingBox(), await key.boundingBox()]
  await key.click()
  await expect(key).toHaveText('Show less')
  expect(await key.boundingBox()).toEqual(place)
  expect((await biography.boundingBox())?.height).toBeGreaterThan((closed?.height ?? 0) + 50)
  await key.click()
  await expect(key).toHaveText('Read all')
  expect(await biography.boundingBox()).toEqual(closed)
})

test('the original Character page is one press away and an unknown one stays as it is', async ({
  page,
}) => {
  await page.goto(url)
  const toggle = page.getByRole('button', { name: 'Original page' })
  await toggle.click()
  await expect(original(page)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Drop Character' })).toBeVisible()
  await expect(page.locator('.skillBlock').first()).toBeVisible()
  await expect(skill(page, 'Strength')).toHaveCount(0)
  await toggle.click()
  await expect(original(page)).toBeHidden()
  await page.goto('/native-items.html?view=Character')
  await expect(page.locator('meridian-stations, meridian-bridge').first()).toBeAttached()
  await expect(page.locator('meridian-screen')).toHaveCount(0)
})

test('Character controls stay in place in every state', async ({ page }) => {
  await page.goto(url)
  const places = () =>
    page
      .locator('meridian-screen :is(.skill, .purse button, .portrait-edit, .profile a)')
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const { x, y, width, height } = node.getBoundingClientRect()
          return [x, y, width, height]
        }),
      )
  await expect(skill(page, 'Strength')).toBeVisible()
  const before = await places()
  async function touch(control: ReturnType<typeof skill>) {
    await control.hover()
    expect(await places()).toEqual(before)
    await page.mouse.down()
    expect(await places()).toEqual(before)
    await page.mouse.move(1, 1)
    await page.mouse.up()
    await control.focus()
    expect(await places()).toEqual(before)
  }
  await touch(skill(page, 'Strength'))
  await touch(skill(page, 'Vehicle Piloting'))
  await touch(page.getByRole('button', { name: 'Assign Skill Points' }))
  await touch(page.getByRole('link', { name: 'Update Avatar' }).last())
  await skill(page, 'Strength').click()
  expect(await places()).toEqual(before)
})
