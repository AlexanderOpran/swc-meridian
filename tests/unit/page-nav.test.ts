import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { noticeIn } from '../../src/adapters/controls'
import PageNav from '../../src/features/screens/PageNav.vue'

const link = (label: string, href = '/members/' + label.toLowerCase(), current = false) => ({
  label,
  note: '',
  href,
  press: null,
  current,
})

afterEach(() => document.body.replaceChildren())

describe('the menus of a page', () => {
  it('gives a single destination a key of its own and opens the rest from one', async () => {
    const press = vi.fn<() => void>()
    const nav = mount(PageNav, {
      attachTo: document.body,
      props: {
        menus: [
          { label: 'Owned', links: [link('Owned', '/members/owned', true)] },
          {
            label: 'Travel',
            links: [link('Rooms'), link('City'), { ...link('Sort', ''), press }],
          },
        ],
      },
    })
    expect(nav.get('.page-nav > a').attributes('aria-current')).toBe('page')
    const panel = nav.get('.page-links')
    expect(panel.findAll('a, button').map((entry) => entry.text())).toEqual([
      'Rooms',
      'City',
      'Sort',
    ])

    // jsdom has no popovers, so only check that the panel is told to close.
    const hide = vi.fn<() => void>()
    Object.assign(panel.element, { hidePopover: hide })
    panel.element.setAttribute('style', 'display: block')
    const [rooms, city, sort] = panel.findAll<HTMLElement>('a, button')
    if (!rooms || !city || !sort) throw new Error('Expected three entries')
    rooms.element.focus()
    await rooms.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(city.element)
    await city.trigger('keydown', { key: 'ArrowUp' })
    await rooms.trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(sort.element)
    await sort.trigger('click')
    expect(hide).toHaveBeenCalledOnce()
    expect(press).toHaveBeenCalledOnce()
    nav.unmount()
  })
})

describe('the answer at the top of a page', () => {
  function area(content: string) {
    const element = document.createElement('div')
    element.innerHTML = content
    return element
  }

  it('reads the words of every answer and warns about a red one', () => {
    expect(noticeIn(null)).toBeNull()
    expect(noticeIn(area('<div class="flash-msg flash-red"> </div>'))).toBeNull()
    expect(
      noticeIn(area('<div class="flash-msg">Moved.</div><div class="flash-msg">Saved.</div>')),
    ).toEqual({ text: 'Moved. Saved.', warning: false })
    expect(
      noticeIn(area('<div class="flash-msg flash-red">The <b>door</b> is locked.</div>')),
    ).toEqual({ text: 'The door is locked.', warning: true })
  })

  it('ignores what the page keeps for browsers without scripts', () => {
    expect(
      noticeIn(area('<noscript><div class="flash-msg flash-red">Turn scripts on</div></noscript>')),
    ).toBeNull()
  })
})
