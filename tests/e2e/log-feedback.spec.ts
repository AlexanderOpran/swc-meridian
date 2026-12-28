import { expect, test } from '@playwright/test'
import { button, compact, fixedDate } from './fixture'

// Exercise the ephemeral preview here. The extension's private repository is
// covered separately by log.spec.ts.
test.use({ reducedMotion: 'reduce', timezoneId: 'UTC' })

test.beforeEach(async ({ baseURL, page }) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw new Error('Loopback only')
  await page.clock.setFixedTime(new Date(`${fixedDate}T12:00:00Z`))
  await page.goto('/log.html')
})

test('compact Log keeps the editing selection and shows feedback in the active view', async ({
  page,
}) => {
  await page.setViewportSize(compact)
  await button(page, 'New note').press('Enter')
  const status = page.getByRole('status')
  const save = button(page, 'Save note')
  const label = page.getByRole('textbox', { name: 'Label' })
  await label.fill('Depot')
  await expect(save).toBeDisabled()
  await expect(status).toHaveText('Add a title or note to save.')
  await page.keyboard.press('Escape')
  await button(page, 'Resume draft').press('Enter')
  await expect(label).toBeFocused()

  const body = page.getByRole('textbox', { name: 'Note', exact: true })
  await body.fill('Next stop at Vandor.')
  await body.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(5, 9, 'backward'))
  await page.keyboard.press('Control+s')
  await expect(status).toHaveText('Saved for this preview')
  await expect(body).toBeFocused()
  expect(
    await body.evaluate((field: HTMLTextAreaElement) => [
      field.selectionStart,
      field.selectionEnd,
      field.selectionDirection,
    ]),
  ).toEqual([5, 9, 'backward'])
  await page.keyboard.type('berth')
  await expect(body).toHaveValue('Next berth at Vandor.')
  await save.click()
  await expect(status).toHaveText('Saved for this preview')

  await button(page, 'Delete').press('Enter')
  await button(page, 'Delete note').press('Enter')
  await expect(button(page, 'New note')).toBeFocused()
  await expect(status).toHaveText('Note deleted')
  await expect(status).toBeInViewport({ ratio: 1 })
  await expect(save).toBeHidden()
})

test('a long Log scrolls within its index and keeps the editor aligned with the header', async ({
  page,
}) => {
  const body = page.getByRole('textbox', { name: 'Note', exact: true })
  const index = page.getByRole('region', { name: 'Saved notes' })
  async function addNote(text: string) {
    await button(page, 'New note').click()
    await body.fill(text)
    await page.keyboard.press('Control+s')
    await expect(page.getByRole('status')).toHaveText('Saved for this preview')
  }
  await addNote('Berth assignments\nReview the new docking schedule.')
  await addNote('Cold storage\nConfirm cargo transfer.')
  await addNote('Handover\nLog the remaining power cells.')
  await addNote('Scout report\nMark a safe approach.')
  await addNote('Repairs\nAsk the yard about the coils.')
  await addNote('Passenger list\nTwo seats are free.')
  await addNote('Farwater run\nCompare both routes.')
  await addNote('Spare parts\nCount the seals.')
  await addNote('Route 8\nCheck the manifest.')
  await expect(index.getByRole('listitem').first().getByRole('button')).toHaveAccessibleName(
    /^Route 8 Check the manifest\./,
  )
  await page.evaluate(() => document.fonts.ready)
  async function checkLayout(width: number, height: number) {
    await page.setViewportSize({ width, height })
    const header = await page.locator('header .brand').boundingBox()
    const book = await page.locator('.book').boundingBox()
    expect(header?.x).toBe(book?.x)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height)
    const room = await index.evaluate((node) => ({
      all: node.scrollHeight,
      seen: node.clientHeight,
    }))
    expect(room.all).toBeGreaterThan(room.seen)
    await expect(button(page, 'Save note')).toBeInViewport({ ratio: 1 })
  }
  await checkLayout(1366, 768)
  await checkLayout(1920, 1080)
  await index.getByRole('button', { name: /Freight handoff/ }).click()
  await body.fill('Ready for pickup.')
  await page.keyboard.press('Control+s')
  await expect(index.getByRole('listitem').first()).toContainText('Ready for pickup.')
  await expect(index.getByRole('listitem').first()).toBeInViewport({ ratio: 1 })
})
