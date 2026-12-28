import { ref, shallowRef, type Component, type Ref, type ShallowRef } from 'vue'
import { concealed, type Notice } from '../adapters/controls'
import type { PageMenu } from '../adapters/page-nav'
import { includeStudies } from '../build-mode'
import { screens, studies } from '../features/screens/registry'
import type { Figure, Preferences, Theme } from '../settings/model'
import screenCss from '../styles/screen.css?inline'
import { Changes, createSurface, discardCopies } from './dom'

/** What the heading of every screen shows. */
export interface Reading {
  readonly title: string
  /** From the outermost place to the innermost. */
  readonly place: readonly string[]
  /** The game's message about the last action. */
  readonly notice: Notice | null
  /** The page's own menus, without the links that the rail already has. */
  readonly nav?: readonly PageMenu[]
  /** Whether the player's character is a man or a woman, on the page that says so. */
  readonly figure?: Figure | null
}

export interface ScreenBinding {
  readonly root: HTMLElement
  /** Other parts of the page that the screen also replaces. */
  readonly also?: readonly HTMLElement[]
  read: () => Reading | null
}

export interface ScreenDefinition {
  readonly name: string
  readonly css: string
  readonly view: Component
  bind: (column: HTMLElement) => ScreenBinding | null
}

export interface ScreenController {
  readonly name: string
  readonly view: Component
  readonly model: ShallowRef<Reading>
  readonly theme: Theme
  readonly figure: Figure
  /** Whether the player looks at the game's own page. */
  readonly original: Ref<boolean>
  readonly showOriginal: (shown: boolean) => void
}

export interface FoundScreen {
  readonly definition: ScreenDefinition
  readonly binding: ScreenBinding
  readonly first: Reading
}

const catalog = includeStudies ? [...screens, ...studies] : screens

export function findScreen(column: HTMLElement): FoundScreen | null {
  for (const definition of catalog) {
    const binding = definition.bind(column)
    const first = binding && !concealed(binding.root) ? binding.read() : null
    if (binding && first) return { definition, binding, first }
  }
  return null
}

/** The game may still be changing the page. Tries again after every change until a screen fits. */
export function awaitScreen(column: HTMLElement, changes: Changes, rebuild: () => void): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const observer = new MutationObserver(() => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (findScreen(column)) rebuild()
    })
  })
  observer.observe(column, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
  })
  changes.abort.signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer)
      observer.disconnect()
    },
    { once: true },
  )
}

export function mountScreen(
  { definition, binding, first }: FoundScreen,
  changes: Changes,
  { theme, figure }: Pick<Preferences, 'theme' | 'figure'>,
  rebuild: () => void,
): { container: HTMLElement; controller: ScreenController } {
  const { root } = binding
  const parts = [root, ...(binding.also ?? [])]
  const surface = createSurface('meridian-screen', screenCss + definition.css)
  changes.mark(surface.host, 'theme', theme)
  // The screen goes in front of the part that comes first in the document.
  const [start] = parts.toSorted((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  )
  ;(start ?? root).before(changes.own(surface.host))
  const model = shallowRef(first)
  const original = ref(false)
  let curtain = new Changes()

  function showOriginal(shown: boolean) {
    original.value = shown
    curtain.close()
    curtain = new Changes()
    if (!shown) for (const part of parts) curtain.mark(part, 'behind')
  }
  showOriginal(false)

  // The original page handles every press, so each change in it is read again.
  const observer = new MutationObserver((records) => {
    discardCopies(records)
    // Meridian itself changes `loading` to fetch a picture that comes into view.
    if (records.every(({ attributeName }) => attributeName === 'loading')) return
    const next = binding.read()
    if (next) model.value = next
    else rebuild()
  })
  for (const part of parts)
    observer.observe(part, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
  // The game may replace the whole content.
  const column = root.parentElement
  const replaced = new MutationObserver(() => {
    if (parts.some((part) => !part.isConnected) || root.parentElement !== column) rebuild()
  })
  if (column) replaced.observe(column, { childList: true })
  changes.abort.signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      replaced.disconnect()
      curtain.close()
    },
    { once: true },
  )
  return {
    container: surface.container,
    controller: {
      name: definition.name,
      view: definition.view,
      model,
      theme,
      figure,
      original,
      showOriginal,
    },
  }
}
