import { getCurrentInstance, onBeforeUnmount, onMounted } from 'vue'

/**
 * Shortcuts of a screen. They work inside it, in a form of the game that it has taken in, and while
 * nothing has the focus. Keys pressed elsewhere on the page are left alone.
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
