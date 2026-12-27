import { expect, type Page } from '@playwright/test'
import { button, compact, select, test } from './fixture'

async function inspectDeepwell(page: Page) {
  await page.goto('/native-items.html')
  const opener = button(page, 'Inspect Deepwell')
  await opener.click()
  await expect(opener).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('dialog', { name: 'Item details' }).getByRole('heading')).toHaveText(
    'Deepwell',
  )
  await expect(button(page, 'Back to items')).toBeFocused()
}

async function hideDeepwell(page: Page) {
  await select(page, 'Deepwell').evaluate((check) =>
    check.closest('tr')?.setAttribute('hidden', ''),
  )
  await expect(page.locator('meridian-item-detail [popover]')).toHaveCount(0)
  await expect(button(page, 'Back to items')).toHaveCount(0)
}

test('a disappearing item leaves an in-progress native edit focused', async ({ page }) => {
  await inspectDeepwell(page)
  const group = page.getByRole('textbox', { name: 'Group name' })
  await group.fill('Survey')
  await group.press('End')
  await group.press('Escape')
  await expect(group).toBeFocused()
  await expect(page.getByRole('dialog', { name: 'Item details' })).toBeVisible()
  await hideDeepwell(page)
  await expect(group).toBeFocused()
  await expect(group).toBeInViewport()
  await page.keyboard.type(' reserve')
  await expect(group).toHaveValue('Survey reserve')
})

test('a disappearing item returns focus when its inspector still owns it', async ({ page }) => {
  await page.setViewportSize(compact)
  await inspectDeepwell(page)
  await hideDeepwell(page)
  await expect(page.getByRole('searchbox', { name: 'Find an item' })).toBeFocused()
})

test('native notices synchronize silent bulk checkbox updates in both directions', async ({
  page,
}) => {
  await page.goto('/native-items.html')
  const deck = page.locator('meridian-deck')
  const search = deck.getByRole('searchbox')
  await search.fill('Deepwell')
  const summary = page.locator('#actions [data-meridian-item-scope]')
  const notice = page.locator('#inventory-all-selected')
  async function setAll(checked: boolean) {
    await notice.evaluate((element, value) => {
      for (const check of document.querySelectorAll<HTMLInputElement>('#listing input.id-selector'))
        check.checked = value
      element.classList.toggle('hidden', !value)
    }, checked)
  }
  await setAll(true)
  await expect(summary).toContainText('All items selected')
  await expect(summary).toContainText('15 selected on this page')
  await expect(button(page, 'Compare 15 selected here')).toBeVisible()
  await setAll(false)
  await expect(summary).toBeHidden()
  await expect(button(page, 'Compare 15 selected here')).toHaveCount(0)
  await expect(search).toHaveValue('Deepwell')
  await expect(search).toBeFocused()
})
