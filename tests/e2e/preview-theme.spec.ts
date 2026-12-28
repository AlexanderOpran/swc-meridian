import { expect, test, type Page } from '@playwright/test'
import { button, closeLog, compact } from './fixture'

// These pages run without an installed extension. Never navigate a real game.
test.beforeEach(({ baseURL }) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw new Error('Loopback only')
})

function link(page: Page, name: string) {
  return page.getByRole('link', { name, exact: true })
}

for (const inventory of ['ships', 'items']) {
  test(`${inventory} preview carries Daywatch through the Log and bare fixture`, async ({
    page,
    context,
  }) => {
    const ships = inventory === 'ships'
    const path = ships ? '/ships.html' : '/'
    const native = ships ? '/native.html' : '/native-items.html'
    const theme = 'data-meridian-theme'
    await page.goto(path)
    await expect(page.locator('meridian-deck')).toHaveAttribute(theme, 'nightwatch')
    if (!ships) {
      await expect(page.locator('meridian-bridge')).toHaveCount(1)
      await expect(button(page, 'Inspect Northline 4')).toBeVisible()
    }
    await link(page, 'Switch to Daywatch').click()
    await expect(page.locator('meridian-deck')).toHaveAttribute(theme, 'daywatch')
    const [log] = await Promise.all([
      context.waitForEvent('page'),
      button(page, 'Captain’s Log').click(),
    ])
    await expect(log.locator('html')).toHaveAttribute(theme, 'daywatch')
    await closeLog(log)

    await link(page, 'Empty inventory').click()
    await expect(page.locator('html')).toHaveAttribute(theme, 'daywatch')
    await link(page, 'Native view').click()
    await expect(link(page, 'Preview')).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(native)
    await expect(page.locator('meridian-deck, [data-meridian-ui]')).toHaveCount(0)
    await link(page, 'Preview').click()
    await expect(page.locator('meridian-deck')).toHaveAttribute(theme, 'daywatch')
    await link(page, 'Full inventory').click()
    await link(page, 'All screens').click()
    await link(page, ships ? 'Items in Daywatch' : 'Older ship study').click()
    await expect(page.locator('meridian-deck')).toHaveAttribute(theme, 'daywatch')
    await link(page, 'Component gallery').click()
    await expect(page.getByRole('combobox', { name: 'Theme' })).toHaveValue('daywatch')
  })
}

test('Daywatch stays selected through the activity directory and inventory rail', async ({
  page,
}) => {
  await page.goto('/items.html?theme=daywatch')
  const dock = page.locator('.swc-content-rightmenu')
  async function visit(name: string) {
    await button(page, 'Navigate').click()
    const directory = page.getByRole('navigation', { name: 'Game destinations' })
    await directory.getByRole('link', { name, exact: true }).click()
    await expect(dock.getByRole('link', { name, exact: true })).toHaveAttribute(
      'data-meridian-current',
      '',
    )
    await expect(page.locator('meridian-bridge')).toHaveAttribute('data-meridian-theme', 'daywatch')
    expect(new URL(page.url()).searchParams.get('theme')).toBe('daywatch')
  }
  await visit('Equipment')
  await visit('Room Travel')
  await visit('Raw Materials')
  await visit('Items')
  await expect(button(page, 'Inspect Northline 4')).toBeVisible()
})

test('a preview link with the former theme name still opens the game activities', async ({
  page,
}) => {
  await page.goto('/items.html?view=Equipment&theme=sounding')
  await expect(page.locator('meridian-bridge')).toHaveAttribute('data-meridian-theme', 'nightwatch')
  await expect(
    page.locator('.swc-content-rightmenu').getByRole('link', { name: 'Equipment', exact: true }),
  ).toHaveAttribute('data-meridian-current', '')
})

test('gallery controls drive the sample states and preserve comparison across theme changes', async ({
  page,
}) => {
  await page.setViewportSize(compact)
  await page.goto('/gallery.html?theme=unknown')
  const theme = page.getByRole('combobox', { name: 'Theme' })
  await expect(theme).toHaveValue('nightwatch')
  const personal = page.getByRole('switch', { name: 'Personal tools' })
  await expect(personal).toBeDisabled()
  await expect(button(page, 'Saving…')).toBeDisabled()
  await page.getByRole('switch', { name: 'Simulate saving' }).click()
  await personal.click()
  await expect(personal).not.toBeChecked()
  const sample = page.getByRole('textbox', { name: 'Sample note' })
  await expect(sample).toBeDisabled()
  await personal.click()
  await sample.fill('Local rehearsal')
  await button(page, 'Save note').click()
  await expect(page.getByText('Saved for this preview')).toBeVisible()

  const ships = page.getByRole('list', { name: 'Fictional ships' })
  await expect(ships.getByRole('checkbox', { name: 'Select Hearthwake' })).toBeDisabled()
  const status = page.getByRole('combobox', { name: 'Filter by status' })
  await status.selectOption('Hull damage')
  await expect(ships.getByRole('listitem')).toHaveCount(3)
  await button(page, 'Compare selected').click()
  await expect(ships.getByRole('listitem')).toHaveCount(2)
  await theme.selectOption('daywatch')
  await expect(page.locator('html')).toHaveAttribute('data-meridian-theme', 'daywatch')
  await expect(sample).toHaveValue('Local rehearsal')
  await button(page, 'Back to results').click()
  await expect(status).toHaveValue('Hull damage')
  await expect(ships.getByRole('listitem')).toHaveCount(3)

  await page.reload()
  await expect(theme).toHaveValue('daywatch')
  await expect(sample).not.toHaveValue('Local rehearsal')
  await link(page, 'Simulate failed saves').click()
  await expect(page.locator('html')).toHaveAttribute('data-meridian-theme', 'daywatch')
  await button(page, 'New note').click()
  const body = page.getByRole('textbox', { name: 'Note', exact: true })
  await body.fill('Retain the sample draft')
  await button(page, 'Save note').click()
  await expect(page.getByRole('alert')).toContainText('storage')
  await expect(body).toHaveValue('Retain the sample draft')
})
