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

// The row height and the narrowest card are shared with stowage.css.
const track = 4
const narrowest = 288

interface Place {
  label: string
  /** The ground under a place. It has no height of its own. */
  sheet: HTMLElement
  heading: HTMLElement
  bodies: HTMLTableSectionElement[]
}

/** Place each heading and body on the grid from its own measured height.
 * Cards keep their intrinsic size, so a new position never changes a measurement. */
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

  /** The columns that fit, and the space between two cards. */
  function measure() {
    const style = getComputedStyle(table)
    const gap = parseFloat(style.columnGap) || 0
    const width = table.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    return { gap, columns: Math.max(1, Math.floor((width + gap) / (narrowest + gap))) }
  }

  function plot() {
    if (signal.aborted || !places.length) return
    const { gap, columns } = measure()
    // A first reading has to happen at the final card width.
    put(table, { columns })
    const height = (element: HTMLElement) => heights.get(element) ?? element.offsetHeight
    // Filters and arrivals keep the plan. Another window size or another set of places redraws it.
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

  // The cards are as wide as their columns, so they report a new window width as well.
  const observer = new ResizeObserver((entries) => {
    for (const { target, borderBoxSize } of entries) {
      const height = borderBoxSize[0]?.blockSize
      if (height) heights.set(target, height)
    }
    // Another number of columns resizes every card again. That has to wait for the next frame.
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

/** One caption supplies visual headings without injecting synthetic inventory rows.
 * CSS reading order follows the shelves. Game scripts still see the original bodies. */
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
    // The heading of the place in use stays lit, so a jump shows where it ended.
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
  /** Every place seen since the page loaded, in the order it appeared. */
  const faces = new Map<string, number>()
  let found: Map<string, number> | null = null
  /** Where all the gear of a place is, beyond the place's own name. */
  const settings = new Map<string, readonly Stop[]>()
  const settingOf = (label: string) => settings.get(label) ?? []
  const setting = (label: string) =>
    settingOf(label)
      .slice(0, 3)
      .map(({ name }) => name)
      .join(' · ')
  let told = ''

  function heading(place: LocationGroup, index: number) {
    const h = document.createElement('h2')
    h.dataset.meridianBay = String(index)
    const name = document.createElement('span')
    name.textContent = place.label || 'Location unavailable'
    const count = document.createElement('small')
    name.append(count)
    const where = setting(place.label)
    if (where) {
      const line = document.createElement('em')
      line.textContent = where
      line.title = where
      name.append(line)
    }
    const art = world(face(place.label))
    // The rule under a heading starts in the color of its world.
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

  /** While something is picked out, each heading says how much of its gear that is. */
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
   * A place keeps its berth through a sort or a filter. An empty one stays on the plan
   * while all places share one band, where it costs no height.
   */
  function charted(items: readonly Item[]) {
    const groups = new Map(locations(items).map((group) => [group.label, group]))
    // Keep each place's emblem stable while players filter locations in and out.
    const taken = new Set([...faces.values()].map((known) => known % worlds.length))
    for (const [label, { keys }] of groups) {
      const gear = items.filter(({ key }) => keys.includes(key))
      settings.set(label, sharedStops(gear))
      if (faces.has(label)) continue
      const place = emblem(label, taken)
      taken.add(place)
      faces.set(label, faceFor(gear[0] && stopOf(gear[0])?.role, place))
    }
    const roomy = grouped.value && groups.size > 0 && faces.size <= (plot?.columns() ?? 0)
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
    // The game can also sort within a place, so compare the sequence and not just membership.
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

    // A rename or charge update does not change the place index or the tab sequence.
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
