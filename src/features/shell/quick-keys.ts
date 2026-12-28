import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { railLinks, type Destination } from './directory'

/** The stations of the rail in their order, so the number of a key is the place on the screen. */
export function quickKeys(links: readonly Destination[]): string[] {
  return railLinks(links)
    .flat()
    .slice(0, 9)
    .map(({ label }) => label)
}

/** True where the player writes, or where a dialog has the page. Such keys are not for Meridian. */
export function occupied(source: HTMLElement): boolean {
  const field =
    source.isContentEditable ||
    source.closest(
      'input:not([type="checkbox"], [type="radio"]), textarea, [role="textbox"], [role="combobox"], [contenteditable]',
    )
  // Meridian's own search fields use no key with Alt.
  if (field && !source.closest('[data-meridian-finder]')) return true
  return !!document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')
}

/** Long enough that Alt+K or a switch to another window doesn't flash the numbers. */
const patience = 260

/**
 * Alt with a number presses the station with that number. While Alt is held, `shown` is true and
 * the rail shows the numbers.
 */
export function useQuickKeys(press: (index: number) => HTMLElement | undefined): Ref<boolean> {
  const shown = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  function hide() {
    clearTimeout(timer)
    shown.value = false
  }

  function down(event: KeyboardEvent) {
    const { altKey, ctrlKey, metaKey, shiftKey, code, key, repeat } = event
    const [source] = event.composedPath()
    if (key === 'Alt' && repeat) return
    clearTimeout(timer)
    // AltGr counts as Ctrl and Alt on some keyboards.
    if (!altKey || ctrlKey || metaKey || shiftKey || event.isComposing) return hide()
    if (!(source instanceof HTMLElement) || occupied(source)) return hide()
    if (key === 'Alt') {
      timer = setTimeout(() => (shown.value = true), patience)
      return
    }
    const [, number] = /^Digit([1-9])$/.exec(code) ?? []
    const station = number && !event.defaultPrevented ? press(Number(number) - 1) : undefined
    if (!station) return hide()
    event.preventDefault()
    if (!repeat) station.click()
  }

  function up(event: KeyboardEvent) {
    if (event.key !== 'Alt') return
    // Otherwise the browser would open its own menu after a look at the numbers.
    if (shown.value) event.preventDefault()
    hide()
  }

  onMounted(() => {
    document.addEventListener('keydown', down)
    document.addEventListener('keyup', up)
    window.addEventListener('blur', hide)
  })
  onBeforeUnmount(() => {
    hide()
    document.removeEventListener('keydown', down)
    document.removeEventListener('keyup', up)
    window.removeEventListener('blur', hide)
  })
  return shown
}
