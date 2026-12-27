import { readFile } from 'node:fs/promises'
import { expect, type Page } from '@playwright/test'
import { audit, button, capture, closeLog, compact, fixedDate, inventory, test } from './fixture'

const draft = {
  title: 'Outer patrol',
  label: 'Winter Orchard',
  body: 'Check the reserve tanks before departing Aldar.',
}

function field(page: Page, name: string) {
  return page.getByRole('textbox', { name, exact: true })
}

async function createNote(log: Page) {
  await expect(button(log, 'Export notes')).toBeDisabled()
  await button(log, 'New note').press('Enter')
  await expect(field(log, 'Title')).toBeFocused()
  await log.keyboard.type(draft.title)
  await log.keyboard.press('Tab')
  await expect(field(log, 'Label')).toBeFocused()
  await log.keyboard.type(draft.label)
  await log.keyboard.press('Tab')
  await expect(field(log, 'Note')).toBeFocused()
  await log.keyboard.type(draft.body)
  await log.keyboard.press('Control+s')
  await expect(log.getByRole('status')).toHaveText('Saved on this device')
  await expect(field(log, 'Note')).toBeFocused()
}

for (const width of [1366, compact.width]) {
  test(`inspect, write a private note, reload and return to the same place at ${width}px`, async ({
    page,
    extension,
  }) => {
    const narrow = width === compact.width
    if (narrow) await page.setViewportSize(compact)
    await inventory(page)
    const group = field(page, 'Group name')
    await group.fill('Unsubmitted group')
    const selection = page.getByRole('checkbox', { name: 'Select Winter Orchard' })
    await selection.check()
    const opener = button(page, 'Inspect Winter Orchard')
    await opener.scrollIntoViewIfNeeded()
    await opener.focus()
    const scroll = () => page.evaluate(() => window.scrollY)
    const listTop = await scroll()
    expect(listTop).toBeGreaterThan(0)
    await page.keyboard.press('Enter')
    const details = page.getByRole('complementary', { name: 'Ship details' })
    await expect(details.getByRole('heading')).toHaveText(draft.label)
    if (narrow) await expect(button(page, 'Back to ships')).toBeFocused()
    const launch = button(page, 'Open Captain’s Log')
    await launch.focus()
    const detailTop = await scroll()
    const log = await extension.launchLog(launch)
    if (narrow) await log.setViewportSize(compact)
    await createNote(log)
    await capture(log, `log-${width}`)
    await audit(log, 'textarea')
    await log.reload()
    if (narrow) await log.getByRole('button', { name: /Outer patrol/ }).press('Enter')
    await expect(field(log, 'Note')).toHaveValue(draft.body)
    if (narrow) {
      await log.keyboard.press('Escape')
      await expect(button(log, 'New note')).toBeFocused()
      await capture(log, 'compact-saved-notes')
    }
    await closeLog(log)
    await expect(launch).toBeFocused()
    await expect.poll(scroll).toBe(detailTop)
    await expect(page.getByText(draft.body)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(opener).toBeFocused()
    await expect(opener).toHaveCSS('outline-style', 'solid')
    await expect.poll(scroll).toBe(listTop)
    await expect(selection).toBeChecked()
    await expect(group).toHaveValue('Unsubmitted group')
  })
}

test('a compact draft remains reachable by keyboard and closing requires confirmation', async ({
  extension,
}) => {
  const log = await extension.open('log')
  await log.setViewportSize(compact)
  await button(log, 'New note').press('Enter')
  const body = field(log, 'Note')
  await body.fill('Still editing')
  await log.keyboard.press('Escape')
  await expect(button(log, 'Resume draft')).toBeFocused()
  await log.keyboard.press('Enter')
  await expect(body).toBeFocused()
  await expect(body).toHaveValue('Still editing')
  await button(log, 'Close log').press('Enter')
  await expect(log.getByRole('dialog', { name: 'Discard unsaved changes?' })).toBeVisible()
  await log.keyboard.press('Escape')
  await expect(body).toHaveValue('Still editing')
  await button(log, 'Close log').press('Enter')
  await Promise.all([log.waitForEvent('close'), button(log, 'Discard changes').press('Space')])
})

test('find, edit and export saved notes, confirm before discarding or deleting', async ({
  extension,
}) => {
  const log = await extension.open('log')
  await createNote(log)
  const search = log.getByRole('searchbox', { name: 'Search notes' })
  const entry = log.getByRole('button', { name: /Outer patrol/ })
  await search.fill('nowhere')
  await expect(log.getByText(/No matching notes/)).toBeVisible()
  await search.fill('ORCHARD')
  await entry.click()
  const edited = 'Reserve tanks checked.'
  await field(log, 'Note').fill(edited)
  await button(log, 'Save note').click()
  await expect(entry).toContainText(edited)
  await field(log, 'Note').fill('Uncommitted text')
  const [file] = await Promise.all([
    log.waitForEvent('download'),
    button(log, 'Export notes').click(),
  ])
  expect(file.suggestedFilename()).toBe(`meridian-log-${fixedDate}.json`)
  const exported: unknown = JSON.parse(await readFile(await file.path(), 'utf8'))
  expect(exported).toMatchObject({
    version: 2,
    notes: [
      { ...draft, body: edited, revision: 2, updatedAt: Date.parse(`${fixedDate}T12:00:00Z`) },
    ],
  })
  await button(log, 'New note').click()
  await expect(log.getByRole('dialog', { name: 'Discard unsaved changes?' })).toBeVisible()
  await button(log, 'Discard changes').click()
  await expect(field(log, 'Note')).toHaveValue('')
  await entry.click()
  await expect(field(log, 'Note')).toHaveValue(edited)
  const remove = button(log, 'Delete')
  await remove.click()
  await expect(log.getByRole('dialog', { name: 'Delete this note?' })).toBeVisible()
  await expect(button(log, 'Cancel')).toBeFocused()
  await audit(log, 'dialog')
  await log.keyboard.press('Escape')
  await expect(remove).toBeFocused()
  await expect(entry).toBeVisible()
  await remove.click()
  await button(log, 'Delete note').click()
  await expect(button(log, 'New note')).toBeFocused()
  await log.reload()
  await expect(log.getByText(/No saved notes yet/)).toBeVisible()
  await expect(button(log, 'Export notes')).toBeDisabled()
})

test('two editors can recover the latest version or keep a conflict as a new note', async ({
  extension,
}) => {
  const first = await extension.open('log')
  await createNote(first)
  const second = await extension.open('log')
  const local = field(first, 'Note')
  const remote = field(second, 'Note')
  await expect(remote).toHaveValue(draft.body)
  await local.fill('Local edits')
  await remote.fill('New revision')
  await button(second, 'Save note').click()
  await expect(first.getByRole('alert')).toContainText('changed in another tab')
  await expect(local).toHaveValue('Local edits')
  await expect(button(first, 'Delete')).toBeDisabled()
  await button(first, 'Reload latest').click()
  await expect(local).toHaveValue('New revision')

  await local.fill('Keep this draft')
  await remote.fill('Last revision')
  await button(second, 'Save note').click()
  await button(first, 'Save as new').click()
  await expect(first.getByRole('status')).toHaveText('Saved on this device')
  await second.reload()
  const notes = second.getByRole('region', { name: 'Saved notes' })
  await expect(notes.getByRole('listitem')).toHaveCount(2)
  await expect(notes.getByText('Keep this draft')).toBeVisible()
  await expect(notes.getByText('Last revision')).toBeVisible()
})
