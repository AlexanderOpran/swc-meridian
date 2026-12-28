import { ref, shallowRef, type Component, type Ref, type ShallowRef } from 'vue'
import { concealed, type Notice } from '../adapters/controls'
import type { PageMenu } from '../adapters/page-nav'
import { includeStudies } from '../build-mode'
import { screens, studies } from '../features/screens/registry'
import type { Preferences } from '../settings/model'
import screenCss from '../styles/screen.css?inline'
import { Changes, createSurface, discardCopies } from './dom'

/** What every screen states before its own content. */
export interface Reading {
  readonly title: string
  /** From the outermost place inward. */
  readonly place: readonly string[]
  /** The game's answer to the last action. */
  readonly notice: Notice | null
  /** The page's own menus, for what the rail doesn't lead to. */
  readonly nav?: readonly PageMenu[]
}

export interface ScreenBinding {
  readonly root: HTMLElement
  /** Parts of the same page that stand beside the root. The screen stands in for them as well. */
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
  /** The untouched page is one press away on every screen. */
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

/** A page can be unreadable for a moment, while it changes. Look again when it has settled. */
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
  theme: Preferences['theme'],
  rebuild: () => void,
): { container: HTMLElement; controller: ScreenController } {
  const { root } = binding
  const parts = [root, ...(binding.also ?? [])]
  const surface = createSurface('meridian-screen', screenCss + definition.css)
  changes.mark(surface.host, 'theme', theme)
  // The screen starts where the page did, whichever of its parts came first.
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

  // The original page answers every press. Read it again after each answer.
  const observer = new MutationObserver((records) => {
    discardCopies(records)
    // Meridian lets a picture load when its copy comes into view. That says nothing new.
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
  // The game may put a whole new page in the place of this one.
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
    controller: { name: definition.name, view: definition.view, model, original, showOriginal },
  }
}
