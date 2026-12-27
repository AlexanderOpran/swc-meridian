import { placeMarks } from '../features/items/faces'
import { shallowRef } from 'vue'
import { locations, type LocationGroup } from '../features/items/locations'
import type { Item } from '../features/items/model'
import { Changes, symbol } from './dom'

function placeMark(index: number) {
  const face = index % placeMarks.length
  const paths = placeMarks[face]
  if (!paths) return symbol('orbit', 20)
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('fill', 'currentColor')
  svg.dataset.meridianFace = String(face)
  for (const shape of paths) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', shape)
    svg.append(path)
  }
  return svg
}

function countText(n: number, unit: string) {
  const suffix = document.createElement('span')
  suffix.textContent = unit
  const text = document.createElement('small')
  text.append(String(n), suffix)
  return text
}

/** Reflow can move the same native editor several shelves up or down.
 * Remember whether it was in view, without following a player who scrolls away. */
function followEditor(table: HTMLTableElement, signal: AbortSignal) {
  if (typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined') return
  let active: { reveal: () => void; close: () => void } | undefined
  function stop() {
    active?.close()
    active = undefined
  }
  function watch(editor: EventTarget | null) {
    stop()
    if (
      !(editor instanceof HTMLElement) ||
      !table.contains(editor) ||
      !editor.matches('input[type="text"], input:not([type]), textarea, [contenteditable="true"]')
    )
      return
    const first = editor.getBoundingClientRect()
    let visible = first.height > 0 && first.bottom > 0 && first.top < innerHeight
    const visibility = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting
    })
    const reveal = () => {
      if (!visible || signal.aborted || document.activeElement !== editor) return
      const box = editor.getBoundingClientRect()
      if (box.height && (box.top < 0 || box.bottom > innerHeight))
        editor.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    }
    // Observe the intrinsic editor only. The table changes height as its tracks settle.
    const size = new ResizeObserver(reveal)
    size.observe(editor)
    visibility.observe(editor)
    window.addEventListener('resize', reveal)
    active = {
      reveal,
      close() {
        size.disconnect()
        visibility.disconnect()
        window.removeEventListener('resize', reveal)
      },
    }
  }
  table.addEventListener('focusin', (event) => watch(event.target), { signal })
  table.addEventListener('focusout', stop, { signal })
  signal.addEventListener('abort', stop, { once: true })
  watch(document.activeElement)
  return () => active?.reveal()
}

/** Fit a column to its own gear. A long name, meter or open editor must not
 * insert a blank slot in every other column. Each body remains intrinsically
 * sized, so reserving more grid tracks does not change the measured height. */
function fitColumns(
  table: HTMLTableElement,
  bodies: Iterable<HTMLTableSectionElement>,
  marks: Changes,
) {
  if (typeof ResizeObserver === 'undefined') return
  const spans = new Map<Element, Changes>()
  const observer = new ResizeObserver((entries) => {
    if (marks.abort.signal.aborted) return
    for (const { target, borderBoxSize } of entries) {
      const height = borderBoxSize[0]?.blockSize
      if (!height) continue
      // Round up to a whole track. The track height is shared with eclipse-bays.css.
      const tracks = String(Math.ceil(height / 5))
      if (target.getAttribute('data-meridian-tracks') === tracks) continue
      spans.get(target)?.close()
      const mark = new Changes()
      mark.mark(target, 'tracks', tracks)
      spans.set(target, mark)
    }
    if (!table.hasAttribute('data-meridian-fit')) marks.mark(table, 'fit')
  })
  for (const body of bodies) observer.observe(body, { box: 'border-box' })
  marks.abort.signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      for (const span of spans.values()) span.close()
      spans.clear()
    },
    { once: true },
  )
}

/** One caption supplies visual headings without injecting synthetic inventory rows.
 * CSS reading order follows the shelves. Game scripts still see the original bodies. */
export function createBays(table: HTMLTableElement, changes: Changes) {
  const supported =
    !table.caption &&
    typeof CSS !== 'undefined' &&
    CSS.supports('reading-flow: grid-rows') &&
    CSS.supports('order: attr(data-meridian-bay type(<integer>), 0)')
  const grouped = shallowRef(supported)
  const caption = supported ? changes.own(table.createCaption()) : null
  let groupMarks = new Changes()
  let markers = new Changes()
  let fitting = new Changes()
  let revealEditor: (() => void) | undefined
  let positions = new Map<HTMLTableSectionElement, number>()
  let labels: LocationGroup[] = []
  const eclipse = table.ownerDocument.documentElement.dataset.meridianTheme === 'eclipse'

  function fit() {
    fitting.close()
    fitting = new Changes()
    if (eclipse && grouped.value && labels.length >= 2 && labels.length <= 6)
      fitColumns(table, positions.keys(), fitting)
  }

  function layout(byPlace: boolean) {
    if (!caption) return
    grouped.value = byPlace
    groupMarks.close()
    groupMarks = new Changes()
    if (byPlace) groupMarks.mark(table, 'bays')
    revealEditor = byPlace ? followEditor(table, groupMarks.abort.signal) : undefined
    fit()
  }
  layout(supported)

  const headings = new Map<string, { heading: HTMLHeadingElement; first: number }>()
  const faces = new Map<string, number>()

  function heading(place: LocationGroup, index: number) {
    const h = document.createElement('h2')
    h.dataset.meridianBay = String(index)
    h.dataset.meridianInPlace = String(place.keys.length)
    const name = document.createElement('span')
    name.textContent = place.label || 'Location unavailable'
    const count = countText(place.keys.length, place.keys.length === 1 ? ' item' : ' items')
    if (!faces.has(place.label)) faces.set(place.label, faces.size)
    const face = faces.get(place.label) ?? index
    // Keep each place's artwork stable while players filter locations in and out.
    if (!eclipse) h.dataset.meridianFace = String(face % 4)
    const mark = eclipse ? placeMark(face) : symbol('orbit', 20)
    h.append(mark, name, count)
    if (place.warnings) {
      const warning = countText(place.warnings, ' with warnings')
      warning.prepend(symbol('warning', 15))
      h.append(warning)
    }
    return h
  }

  function organize(
    items: readonly Item[],
    rowFor: (key: number) => HTMLTableRowElement | undefined,
  ) {
    if (!caption) return items.map(({ key }) => key)
    const groups = locations(items)
    const next = new Map<HTMLTableSectionElement, number>()
    groups.forEach((place, index) => {
      for (const key of place.keys) {
        const body = rowFor(key)?.parentElement
        if (body instanceof HTMLTableSectionElement) next.set(body, index)
      }
    })
    const changed =
      positions.size !== next.size || [...next].some(([body, i]) => positions.get(body) !== i)
    if (changed) {
      markers.close()
      markers = new Changes()
      markers.mark(table, 'bay-count', String(groups.length))
      for (const [body, index] of next) {
        markers.mark(body, 'bay', String(index))
        markers.mark(body, 'in-place', String(groups[index]?.keys.length ?? 1))
      }
      positions = next
    }

    // A rename or charge update does not change the place index or the tab sequence.
    if (
      labels.length !== groups.length ||
      groups.some((place, i) => {
        const prior = labels[i]
        return (
          !prior ||
          prior.label !== place.label ||
          prior.keys[0] !== place.keys[0] ||
          prior.keys.length !== place.keys.length ||
          prior.warnings !== place.warnings
        )
      })
    ) {
      headings.clear()
      caption.replaceChildren(
        ...groups.map((place, index) => {
          const h = heading(place, index)
          const first = place.keys[0]
          if (first !== undefined) headings.set(place.label, { heading: h, first })
          return h
        }),
      )
      labels = groups
    }
    if (changed) {
      fit()
      revealEditor?.()
    }
    return groups.flatMap((group) => group.keys)
  }

  function jump(label: string) {
    const place = headings.get(label)
    if (!place || !grouped.value) return
    place.heading.scrollIntoView({ block: 'start', behavior: 'instant' })
    if (window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) {
      place.heading.animate(
        [{ backgroundColor: 'var(--m-selected)' }, { backgroundColor: 'transparent' }],
        { duration: 770, easing: 'cubic-bezier(.16, 1, .3, 1)' },
      )
    }
    return place.first
  }

  changes.abort.signal.addEventListener(
    'abort',
    () => {
      groupMarks.close()
      markers.close()
      fitting.close()
      positions.clear()
      headings.clear()
      faces.clear()
    },
    { once: true },
  )
  function face(label: string) {
    return faces.get(label) ?? 0
  }
  return { caption, grouped, supported, layout, organize, jump, face }
}
