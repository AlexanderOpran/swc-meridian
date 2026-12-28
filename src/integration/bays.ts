import { shallowRef } from 'vue'
import { locations, sharedStops, stopOf, type LocationGroup } from '../features/items/locations'
import type { Item, Stop } from '../features/items/model'
import { arrange, type Berth } from '../features/items/stowage'
import { backdrop, emblem, faceFor, world, worlds } from '../features/items/worlds'
import { Changes, symbol } from './dom'
import { drawGlyph } from './draw'

function countText(n: number | string, unit: string) {
  const suffix = document.createElement('span')
  suffix.textContent = unit
  const text = document.createElement('small')
  text.append(String(n), suffix)
  return text
}

const unit = (n: number) => (n === 1 ? ' item' : ' items')

/**
 * A new layout can move an open editor far up or down. Scroll it back into view if it was in view
 * before, unless the player has scrolled away.
 */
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
    // Observe only the editor. The height of the table changes several times during one layout.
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

// Pixels. The grid row and the narrowest card have the same values in stowage.css and plan.css.
const track = 4
const narrowest = 288

interface Place {
  label: string
  /** Background of a whole place, behind its cards. It takes no space of its own. */
  sheet: HTMLElement
  heading: HTMLElement
  bodies: HTMLTableSectionElement[]
}

/**
 * Place headings and cards on the grid by their measured height. A card's height doesn't depend on
 * its position, so this can't loop.
 */
function plotStowage(table: HTMLTableElement, signal: AbortSignal) {
  const plotted = new Set<Element>()
  const heights = new WeakMap<Element, number>()
  let places: Place[] = []
  let settled: { columns: number; names: string; berths: readonly Berth[] } | undefined
  let frame = 0

  function put(element: Element, values: Record<string, number>) {
    plotted.add(element)
    for (const [name, value] of Object.entries(values)) {
      const attribute = 'data-meridian-' + name
      if (element.getAttribute(attribute) !== String(value))
        element.setAttribute(attribute, String(value))
    }
  }

  function lift(element: Element) {
    for (const name of ['column', 'row', 'span', 'width', 'order', 'columns'])
      element.removeAttribute('data-meridian-' + name)
  }

  /** Number of columns that fit, and the gap between two cards in pixels. */
  function measure() {
    const style = getComputedStyle(table)
    const gap = parseFloat(style.columnGap) || 0
    const width = table.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    return { gap, columns: Math.max(1, Math.floor((width + gap) / (narrowest + gap))) }
  }

  function plot() {
    if (signal.aborted || !places.length) return
    const { gap, columns } = measure()
    // Set the columns first, because the height of a card depends on its width.
    put(table, { columns })
    const height = (element: HTMLElement) => heights.get(element) ?? element.offsetHeight
    // Keep the columns of each place after a filter or an update. Assign them again only for
    // another window width or another set of places.
    const names = JSON.stringify(places.map(({ label }) => label))
    const known = settled?.columns === columns && settled.names === names ? settled : undefined
    const plan = arrange(
      places.map(({ heading, bodies }) => ({
        heading: height(heading),
        items: bodies.map(height),
      })),
      columns,
      track,
      gap,
      known?.berths,
    )
    settled = { columns, names, berths: plan.berths }
    places.forEach(({ sheet, heading, bodies }, index) => {
      const bay = plan.headings[index]
      if (bay) {
        put(heading, { ...bay, order: index * 1000 })
        put(sheet, { ...bay })
      }
      bodies.forEach((body, i) => {
        const cell = plan.items[index]?.[i]
        if (cell) put(body, { ...cell, order: index * 1000 + i + 1 })
      })
    })
  }

  // Cards follow the window width, so this also reports a resize.
  const observer = new ResizeObserver((entries) => {
    for (const { target, borderBoxSize } of entries) {
      const height = borderBoxSize[0]?.blockSize
      if (height) heights.set(target, height)
    }
    // A new number of columns resizes all cards again. Wait a frame to avoid a ResizeObserver loop.
    if (settled?.columns === measure().columns) plot()
    else {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(plot)
    }
  })
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      plotted.forEach(lift)
      plotted.clear()
    },
    { once: true },
  )

  function stowPlaces(next: Place[]) {
    const kept = new Set<Element>([
      table,
      ...next.flatMap((p) => [p.sheet, p.heading, ...p.bodies]),
    ])
    for (const element of plotted) {
      if (kept.has(element)) continue
      observer.unobserve(element)
      lift(element)
      plotted.delete(element)
    }
    places = next
    for (const { heading, bodies } of places) {
      observer.observe(heading, { box: 'border-box' })
      for (const body of bodies) observer.observe(body, { box: 'border-box' })
    }
    plot()
  }

  return { stow: stowPlaces, columns: () => measure().columns }
}

/**
 * All headings live in one caption, because the game's scripts expect only item rows in the table.
 * CSS reading order follows the visual order.
 */
export function createBays(table: HTMLTableElement, changes: Changes, byPlace: boolean) {
  const supported =
    !table.caption &&
    typeof ResizeObserver !== 'undefined' &&
    typeof CSS !== 'undefined' &&
    CSS.supports('reading-flow: grid-order') &&
    CSS.supports('order: attr(data-meridian-order type(<integer>), 0)')
  const grouped = shallowRef(supported && byPlace)
  const caption = supported ? changes.own(table.createCaption()) : null
  let groupMarks = new Changes()
  let markers = new Changes()
  let revealEditor: (() => void) | undefined
  let plot: ReturnType<typeof plotStowage> | undefined
  let positions = new Map<HTMLTableSectionElement, number>()
  let labels: LocationGroup[] = []

  function stowed() {
    const bays = labels.map(({ label }) => ({
      label,
      made: headings.get(label),
      bodies: [] as HTMLTableSectionElement[],
    }))
    for (const [body, index] of positions) bays[index]?.bodies.push(body)
    return bays.flatMap(({ label, made, bodies }) =>
      made ? [{ label, sheet: made.sheet, heading: made.heading, bodies }] : [],
    )
  }

  let standing: string | undefined
  function stand(index: number | undefined) {
    standing = index === undefined ? undefined : labels[index]?.label
    for (const [label, { heading }] of headings)
      heading.toggleAttribute('data-meridian-here', label === standing)
  }

  function layout(byPlace: boolean) {
    if (!caption) return
    grouped.value = byPlace
    groupMarks.close()
    groupMarks = new Changes()
    plot = undefined
    revealEditor = undefined
    if (!byPlace) return
    const { signal } = groupMarks.abort
    groupMarks.mark(table, 'bays')
    // Mark the heading of the place that has the focus.
    table.addEventListener(
      'focusin',
      ({ target }) => {
        const body = target instanceof Element ? target.closest('tbody') : null
        stand(body ? positions.get(body) : undefined)
      },
      { signal },
    )
    table.addEventListener(
      'focusout',
      ({ relatedTarget }) => {
        if (!(relatedTarget instanceof Node) || !table.contains(relatedTarget)) stand(undefined)
      },
      { signal },
    )
    revealEditor = followEditor(table, signal)
    plot = plotStowage(table, signal)
    plot.stow(stowed())
  }

  const headings = new Map<
    string,
    {
      sheet: HTMLElement
      heading: HTMLHeadingElement
      count: HTMLElement
      first: number | undefined
    }
  >()
  let headingMarks = new Changes()
  /** Glyph of each place, in order of first appearance. */
  const faces = new Map<string, number>()
  let found: Map<string, number> | null = null
  /** Stops that all items of a place share, without the place itself. */
  const settings = new Map<string, readonly Stop[]>()
  const settingOf = (label: string) => settings.get(label) ?? []
  const setting = (label: string) => settingOf(label).map(({ name }) => name)
  let told = ''

  function heading(place: LocationGroup, index: number) {
    const h = document.createElement('h2')
    h.dataset.meridianBay = String(index)
    const name = document.createElement('span')
    name.textContent = place.label || 'Location unavailable'
    const count = document.createElement('small')
    name.append(count)
    const where = setting(place.label)
    if (where.length) {
      const line = document.createElement('em')
      line.title = where.join(' · ')
      // One element per stop, so a narrow heading can drop whole names from the end.
      line.append(
        ...where.flatMap((stop, i) => {
          const part = document.createElement('span')
          part.textContent = i ? '· ' + stop : stop
          return i ? [' ', part] : [part]
        }),
      )
      name.append(line)
    }
    const art = world(face(place.label))
    // Sets the color of the line under the heading.
    headingMarks.mark(h, 'tone', art.tone)
    const horizon = drawGlyph(backdrop(face(place.label)), headingMarks)
    horizon.setAttribute('data-meridian-horizon', '')
    h.append(horizon, drawGlyph(art, headingMarks), name)
    if (place.warnings) {
      const warning = countText(place.warnings, ' with warnings')
      warning.prepend(symbol('warning', 15))
      h.append(warning)
    }
    const sheet = document.createElement('span')
    sheet.setAttribute('data-meridian-sheet', '')
    return { sheet, heading: h, count, first: place.keys[0] }
  }

  /** During a search or a place filter, headings show “2 of 5” instead of “5”. */
  function countUp() {
    for (const { label, keys } of labels) {
      const place = headings.get(label)
      if (!place) continue
      const hits = found?.get(label) ?? 0
      const next = found
        ? countText(hits + ' of ' + keys.length, hits === 1 ? ' matches' : ' match')
        : countText(keys.length, unit(keys.length))
      if (place.count.textContent !== next.textContent)
        place.count.replaceChildren(...next.childNodes)
      place.heading.toggleAttribute('data-meridian-idle', found !== null && !hits)
    }
  }

  /**
   * The places to show. Known places keep their order, and an empty one stays while all places fit
   * in one row.
   */
  function charted(items: readonly Item[]) {
    const groups = new Map(locations(items).map((group) => [group.label, group]))
    // Reserve the glyphs that known places already use.
    const taken = new Set([...faces.values()].map((known) => known % worlds.length))
    for (const [label, { keys }] of groups) {
      const gear = items.filter(({ key }) => keys.includes(key))
      settings.set(label, sharedStops(gear))
      if (faces.has(label)) continue
      const place = emblem(label, taken)
      taken.add(place)
      faces.set(label, faceFor(gear[0] && stopOf(gear[0])?.role, place))
    }
    const roomy =
      grouped.value &&
      groups.size > 0 &&
      // Most of the time no place is empty, and then nothing has to be measured.
      faces.size > groups.size &&
      faces.size <= (plot?.columns() ?? 0)
    return Array.from(faces.keys(), (label) => {
      const none: LocationGroup = { label, keys: [], warnings: 0, checked: 0 }
      return groups.get(label) ?? (roomy ? none : undefined)
    }).filter((group) => group !== undefined)
  }

  function organize(
    items: readonly Item[],
    rowFor: (key: number) => HTMLTableRowElement | undefined,
  ) {
    const groups = charted(items)
    if (!caption) return items.map(({ key }) => key)
    const next = new Map<HTMLTableSectionElement, number>()
    groups.forEach((place, index) => {
      for (const key of place.keys) {
        const body = rowFor(key)?.parentElement
        if (body instanceof HTMLTableSectionElement) next.set(body, index)
      }
    })
    // The game can also sort within a place, so compare the order too.
    const sequence = [...next]
    const changed =
      positions.size !== next.size ||
      [...positions].some(([body, i], n) => sequence[n]?.[0] !== body || sequence[n]?.[1] !== i)
    if (changed) {
      markers.close()
      markers = new Changes()
      for (const [body, index] of next) markers.mark(body, 'bay', String(index))
      positions = next
    }

    // Rebuild the headings only when something that they show has changed.
    const telling = JSON.stringify(groups.map(({ label }) => setting(label)))
    const relabelled =
      telling !== told ||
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
    if (relabelled) {
      headings.clear()
      headingMarks.close()
      headingMarks = new Changes()
      caption.replaceChildren(
        ...groups.flatMap((place, index) => {
          const made = heading(place, index)
          headings.set(place.label, made)
          made.heading.toggleAttribute('data-meridian-here', place.label === standing)
          return [made.sheet, made.heading]
        }),
      )
      labels = groups
      told = telling
      countUp()
    }
    if (changed || relabelled) plot?.stow(stowed())
    if (changed) revealEditor?.()
    return groups.flatMap((group) => group.keys)
  }

  function jump(label: string) {
    const place = headings.get(label)
    if (!place || !grouped.value) return
    if (window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) {
      const lit = 'inset 0 0 0 2px var(--tone), 0 0 0 2px var(--tone), 0 0 26px var(--tone)'
      const rest = getComputedStyle(place.heading).boxShadow
      place.heading.animate({ boxShadow: [lit, lit, rest] }, { duration: 1100, easing: 'ease-out' })
    }
    return place.first
  }

  function tally(matches: readonly Item[] | null) {
    found = matches && new Map(locations(matches).map(({ label, keys }) => [label, keys.length]))
    countUp()
  }

  layout(grouped.value)
  changes.abort.signal.addEventListener(
    'abort',
    () => {
      groupMarks.close()
      markers.close()
      headingMarks.close()
      positions.clear()
      headings.clear()
      faces.clear()
    },
    { once: true },
  )
  function face(label: string) {
    return faces.get(label) ?? 0
  }
  return { caption, grouped, supported, layout, organize, tally, jump, face, settingOf }
}
