import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { demoSettings } from '../../preview/demos'
import LogPage from '../../src/features/log/LogPage.vue'
import { LogError, type LogRepository, type Note } from '../../src/features/log/model'
import { defaults, inactive } from '../../src/settings/model'

const saved: Note = {
  id: 'freighter',
  title: 'Return to port',
  body: 'Book berth <4>',
  label: 'East channel',
  updatedAt: 1_767_600_000_000,
  revision: 1,
}
const revised = { ...saved, revision: 2, body: 'Other tab’s edit' }

function renderLog() {
  const store = demoSettings()
  const preferences = vi.spyOn(store, 'get')
  const unsubscribe = vi.fn()
  const watch = vi.spyOn(store, 'watch').mockReturnValue(unsubscribe)
  const stop = vi.fn()
  const repository = {
    list: vi.fn<LogRepository['list']>().mockResolvedValue([saved]),
    save: vi.fn<LogRepository['save']>(),
    remove: vi.fn<LogRepository['remove']>(),
    watch: vi.fn<LogRepository['watch']>().mockReturnValue(stop),
  }
  const page = mount(LogPage, { props: { store, repository }, attachTo: document.body })
  const dialog = page.get('dialog').element
  // jsdom has the `open` state of a dialog but not its methods.
  dialog.showModal = () => {
    dialog.open = true
  }
  dialog.close = () => {
    dialog.open = false
  }
  onTestFinished(() => {
    if (page.exists()) page.unmount()
    document.body.replaceChildren()
  })

  function button(label: string) {
    const control = page.findAll('button').find((item) => item.text() === label)
    if (!control) throw new Error('Missing button ' + label)
    return control
  }
  async function toggleTools(allowed: boolean) {
    preferences.mockResolvedValue(allowed ? defaults : inactive)
    watch.mock.calls[0]?.[0]()
    await flushPromises()
  }
  return { page, repository, button, dialog, toggleTools, preferences, watch, stop, unsubscribe }
}

function saveShortcut() {
  const event = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

function warnsOnExit() {
  return !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
}

describe('Personal Notes editor', () => {
  it('restores a note, keeps a failed draft, retries by keyboard and releases listeners', async () => {
    const { page, repository, stop, unsubscribe } = renderLog()
    await flushPromises()
    expect(page.get<HTMLInputElement>('[aria-label="Title"]').element.value).toBe(saved.title)
    const body = page.get('textarea')
    expect(body.element.value).toBe(saved.body)
    expect(warnsOnExit()).toBe(false)
    await body.setValue('New departure')
    expect(warnsOnExit()).toBe(true)
    repository.save.mockRejectedValueOnce(new LogError('storage'))
    await page.get('form').trigger('submit')
    await flushPromises()
    expect(page.get('[role="alert"]').text()).toContain('storage')
    expect(body.element.value).toBe('New departure')
    expect(warnsOnExit()).toBe(true)

    const result = { ...revised, body: 'New departure' }
    repository.save.mockResolvedValueOnce(result)
    repository.list.mockResolvedValue([result])
    expect(saveShortcut()).toBe(true)
    await flushPromises()
    expect(repository.save).toHaveBeenLastCalledWith(
      { title: saved.title, label: saved.label, body: result.body },
      saved,
    )
    expect(page.get('[role="status"]').text()).toContain('Saved')
    expect(warnsOnExit()).toBe(false)
    await body.setValue('One more edit')
    page.unmount()
    expect(stop).toHaveBeenCalledOnce()
    expect(unsubscribe).toHaveBeenCalledOnce()
    expect(warnsOnExit()).toBe(false)
    expect(saveShortcut()).toBe(false)
  })

  it('blocks overwrite after a conflicting save and preserves both versions when saving a copy', async () => {
    const { page, button, repository } = renderLog()
    await flushPromises()
    const body = page.get('textarea')
    await body.setValue('My edit')
    repository.list.mockResolvedValue([revised])
    repository.save.mockRejectedValueOnce(new LogError('conflict'))
    await page.get('form').trigger('submit')
    await flushPromises()
    expect(page.get('[role="alert"]').text()).toContain('another tab')
    expect(body.element.value).toBe('My edit')
    expect(button('Delete').element.disabled).toBe(true)
    saveShortcut()
    expect(repository.save).toHaveBeenCalledOnce()

    repository.save.mockRejectedValueOnce(new LogError('storage'))
    button('Save as new').element.focus()
    await button('Save as new').trigger('click')
    await flushPromises()
    expect(page.text()).toContain('storage')
    expect(document.activeElement).toBe(button('Save as new').element)
    expect(body.element.value).toBe('My edit')

    const copy = { ...saved, body: 'My edit', id: 'copy' }
    repository.save.mockResolvedValueOnce(copy)
    repository.list.mockResolvedValue([copy, revised])
    await button('Save as new').trigger('click')
    await flushPromises()
    expect(repository.save).toHaveBeenLastCalledWith(
      { title: saved.title, label: saved.label, body: copy.body },
      undefined,
    )
    expect(page.get('ul').text()).toContain(revised.body)
    expect(page.get('[aria-current]').text()).toContain(copy.body)
    expect(warnsOnExit()).toBe(false)
  })

  it('requires explicit reload to discard a draft after another tab changes the note', async () => {
    const { page, button, repository } = renderLog()
    await flushPromises()
    const body = page.get('textarea')
    await body.setValue('Draft')
    repository.list.mockResolvedValue([revised])
    repository.watch.mock.calls[0]?.[0]()
    await flushPromises()
    expect(body.element.value).toBe('Draft')
    await button('Reload latest').trigger('click')
    expect(body.element.value).toBe(revised.body)
    expect(repository.save).not.toHaveBeenCalled()
  })

  it('supports cancel and explicit discard before emitting the close intent', async () => {
    const { page, dialog, button } = renderLog()
    await flushPromises()
    await page.get('textarea').setValue('Draft')
    await button('Close notes').trigger('click')
    await flushPromises()
    expect(dialog.open).toBe(true)
    expect(document.activeElement).toBe(button('Cancel').element)
    await page.get('dialog').trigger('cancel')
    expect(page.emitted('close')).toBeUndefined()
    expect(page.get('textarea').element.value).toBe('Draft')
    await button('Close notes').trigger('click')
    await button('Discard changes').trigger('click')
    expect(page.emitted('close')).toEqual([[]])
    expect(warnsOnExit()).toBe(false)
  })

  it('returns focus to New note on Escape and provides a route back to unsaved work', async () => {
    const compact = window.matchMedia('all')
    vi.spyOn(window, 'matchMedia').mockReturnValue(compact)
    const { page, button } = renderLog()
    await flushPromises()
    await page.get('[aria-current]').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.activeElement).toBe(button('New note').element)
    await button('New note').trigger('click')
    await page.get('textarea').setValue('Still editing')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.activeElement).toBe(button('Resume draft').element)
    await button('Resume draft').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(page.get('textarea').element)
    expect(page.get('textarea').element.value).toBe('Still editing')
    await button('Notes').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(button('Resume draft').element)
  })

  it('waits for delete confirmation and restores focus to New note', async () => {
    const { page, button, repository } = renderLog()
    await flushPromises()
    await button('Delete').trigger('click')
    await button('Cancel').trigger('click')
    expect(repository.remove).not.toHaveBeenCalled()
    repository.list.mockResolvedValue([])
    repository.remove.mockResolvedValue(undefined)
    await button('Delete').trigger('click')
    await button('Delete note').trigger('click')
    await flushPromises()
    expect(repository.remove).toHaveBeenCalledExactlyOnceWith(saved)
    expect(page.text()).toContain('No saved notes')
    expect(document.activeElement).toBe(button('New note').element)
  })

  it('never applies an open delete confirmation to a newer revision', async () => {
    const { page, button, repository } = renderLog()
    await flushPromises()
    await button('Delete').trigger('click')
    repository.list.mockResolvedValue([revised])
    repository.watch.mock.calls[0]?.[0]()
    await flushPromises()
    await button('Delete note').trigger('click')
    await flushPromises()
    expect(repository.remove).not.toHaveBeenCalled()
    expect(page.get('textarea').element.value).toBe(revised.body)
    expect(page.get('[role="alert"]').text()).toContain('another tab')
  })

  it('keeps damaged storage read-only and allows a retry', async () => {
    const { page, button, repository } = renderLog()
    repository.list.mockRejectedValueOnce(new LogError('damaged'))
    await flushPromises()
    expect(page.get('[role="alert"]').text()).toContain('untouched')
    expect(page.get('textarea').element.readOnly).toBe(true)
    expect(button('New note').element.disabled).toBe(true)
    await button('Retry').trigger('click')
    await flushPromises()
    expect(page.get('textarea').element.value).toBe(saved.body)
    expect(repository.watch).toHaveBeenCalledOnce()
  })

  it('hides private content while disabled, suspends shortcuts and resumes the local draft', async () => {
    const { page, toggleTools, stop } = renderLog()
    await flushPromises()
    await page.get('textarea').setValue('Private draft')
    await toggleTools(false)
    expect(stop).toHaveBeenCalledOnce()
    expect(page.text()).not.toContain(saved.title)
    expect(page.find('textarea').exists()).toBe(false)
    expect(saveShortcut()).toBe(false)
    await toggleTools(true)
    expect(page.get('textarea').element.value).toBe('Private draft')
  })

  it('hides an open log on a failed settings refresh and restores the draft on retry', async () => {
    const { page, button, preferences, watch, repository, stop } = renderLog()
    await flushPromises()
    await page.get('textarea').setValue('Private draft')
    preferences.mockRejectedValueOnce(new Error('Storage unavailable'))
    watch.mock.calls[0]?.[0]()
    await flushPromises()

    expect(page.get('[role="alert"]').text()).toContain('settings')
    expect(page.text()).not.toContain(saved.title)
    expect(page.text()).not.toContain('Export notes')
    expect(page.find('textarea').exists()).toBe(false)
    expect(stop).toHaveBeenCalledOnce()
    expect(saveShortcut()).toBe(false)
    expect(repository.save).not.toHaveBeenCalled()
    expect(warnsOnExit()).toBe(true)

    await button('Retry').trigger('click')
    await flushPromises()
    expect(page.find('[role="alert"]').exists()).toBe(false)
    expect(page.get('textarea').element.value).toBe('Private draft')
    expect(button('Save note').element.disabled).toBe(false)
    expect(button('Export notes').element.disabled).toBe(false)
    expect(repository.watch).toHaveBeenCalledTimes(2)
    expect(repository.list).toHaveBeenCalledTimes(2)
    expect(watch).toHaveBeenCalledOnce()
  })

  it('does not request new private data when a pending save finishes after unmount', async () => {
    const { page, repository } = renderLog()
    await flushPromises()
    let finish: ((result: Note) => void) | undefined
    const write = new Promise<Note>((resolve) => {
      finish = resolve
    })
    repository.save.mockReturnValueOnce(write)
    await page.get('textarea').setValue(revised.body)
    await page.get('form').trigger('submit')
    expect(repository.save).toHaveBeenCalledOnce()
    page.unmount()
    finish?.(revised)
    await flushPromises()
    expect(repository.list).toHaveBeenCalledOnce()
  })

  it('reports an export error even when compact layout hides the editor', async () => {
    const { page, button } = renderLog()
    await flushPromises()
    const url = window.URL
    vi.stubGlobal('URL', {
      createObjectURL: () => {
        throw new Error('Unavailable')
      },
    })
    try {
      await button('Export notes').trigger('click')
      const error = page.get('[role="alert"]')
      expect(error.text()).toContain('export')
      expect(error.element.closest('form')).toBeNull()
    } finally {
      vi.stubGlobal('URL', url)
    }
  })
})
