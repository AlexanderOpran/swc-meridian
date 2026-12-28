import { getCurrentInstance, onBeforeUnmount, onMounted } from 'vue'

/**
 * Keys for a whole screen. They work from anywhere in it, and when nothing has the focus, because
 * the control that had it may be gone. A form of the game that a screen has taken in belongs to it.
 * A key in a menu or a field elsewhere on the page is not ours.
 */
export function useScreenKeys(handle: (event: KeyboardEvent) => void): void {
  const screen = getCurrentInstance()
  function listen(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing) return
    const path = event.composedPath()
    const [target] = path
    const own: unknown = screen?.proxy?.$el
    const here =
      target === document.body ||
      target === document.documentElement ||
      path.some(
        (node) =>
          node === own ||
          (node instanceof Element && node.matches('meridian-screen, [data-meridian-writing]')),
      )
    if (here) handle(event)
  }
  onMounted(() => document.addEventListener('keydown', listen))
  onBeforeUnmount(() => document.removeEventListener('keydown', listen))
}
