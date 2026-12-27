import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import GameHeader from '../../src/features/shell/GameHeader.vue'

function header() {
  return mount(GameHeader, {
    attachTo: document.body,
    props: {
      links: [{ group: 'Control', label: 'Equipment', href: '/equipment', current: true }],
      opening: false,
      failed: false,
      tools: true,
    },
  })
}

describe('game header feedback', () => {
  it('keeps the original search when a Log launch fails or tools become unavailable', async () => {
    const wrapper = header()
    try {
      await wrapper.get('.navigate').trigger('click')
      await wrapper.get('input').setValue('equip')
      const log = wrapper.get('.flight-log')
      await log.trigger('click')
      expect(wrapper.emitted('log')).toHaveLength(1)
      await wrapper.setProps({ opening: true })
      expect(log.attributes('aria-busy')).toBe('true')
      expect(log.text()).toContain('Opening')
      await wrapper.setProps({ opening: false, failed: true })
      const failure = wrapper.get('[role="alert"]')
      expect(failure.text()).toContain('browser toolbar')
      expect(failure.element.nextElementSibling).toBe(wrapper.get('.directory').element)
      await wrapper.setProps({ tools: false, failed: false })
      expect(wrapper.find('.flight-log').exists()).toBe(false)
      expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('equip')
    } finally {
      wrapper.unmount()
    }
  })

  it('lets a text composition finish before handing focus to a destination', async () => {
    const wrapper = header()
    try {
      await wrapper.get('.navigate').trigger('click')
      const input = wrapper.get('input').element
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
      )
      expect(document.activeElement).toBe(input)
      await wrapper.get('input').trigger('keydown', { key: 'Enter' })
      expect(document.activeElement).toBe(wrapper.get('.directory a').element)
      await wrapper.get('.directory a').trigger('keydown', { key: 'Escape' })
      expect(document.activeElement).toBe(wrapper.get('.navigate').element)
    } finally {
      wrapper.unmount()
    }
  })
})
