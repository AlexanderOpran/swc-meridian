import type {
  Action,
  Check,
  EquipmentModel,
  Gear,
  Size,
  Slot,
  StatGroup,
} from '../features/equipment/model'
import type { Load } from '../features/screens/load'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import { controlOf, fill, localKeys, measure, noticeIn, wordsOf } from './controls'
import { plainLink } from './navigation'
import { pageLink, readPageNav, type PageLink } from './page-nav'
import { factOf, linesOf, readMeter } from './swc'

// The body figure is in the side panel and the gear is in one form. The player can fold both away,
// so hidden cards are read too.

const all = <T extends HTMLElement>(root: ParentNode, selector: string) =>
  Array.from(root.querySelectorAll<T>(selector))

/** Reads “18.6 kg / 40 kg” from the text of the bar, because its attributes count in tons. */
function readLoad(root: Element | null | undefined): Load | null {
  const [now = '', max = '', ...more] = readMeter(root)?.text.split('/') ?? []
  const load = { now: measure(now), max: measure(max) }
  return load.now === null || load.max === null || more.length
    ? null
    : { now: load.now, max: load.max }
}

function sizeOf(text: string | undefined): Size | null {
  const value = measure(text ?? '')
  return text && value !== null ? { text, value } : null
}

/** Reads slot codes such as “1 32 128 256”, one for each slot that takes the item. */
const codesOf = (element: HTMLElement) =>
  (element.dataset.slots?.match(/\d+/gu) ?? []).map(Number).filter((code) => code > 0)

/** Clicks an element even when the page has folded it away, because it still works then. */
const press = (element: HTMLElement) => () => {
  if (element.isConnected) element.click()
}

function checkOf(card: HTMLElement): Check | null {
  const box = card.querySelector<HTMLInputElement>('.check_wrap input[type="checkbox"]')
  return (
    box && {
      on: () => box.checked,
      enabled: !box.disabled,
      press: () => {
        if (box.isConnected && !box.disabled) box.click()
      },
    }
  )
}

/**
 * The outline picture of an empty slot. It comes before the slot, sometimes behind a frame picture.
 */
function outlineOf(place: HTMLElement) {
  let at = place.previousElementSibling
  while (at?.matches('img.slot:not(.empty_slot)')) at = at.previousElementSibling
  return at instanceof HTMLImageElement && at.matches('.empty_slot') ? painterOf(at, true) : null
}

function readStats(panel: Element | null): StatGroup[] {
  return all(panel ?? document.createElement('div'), ':scope > .desc_expand').map((group) => {
    const lines = all(group, 'p, li').filter((line) => wordsOf(line))
    const [head] = lines
    const name = head?.querySelector('strong') ? wordsOf(head).replace(/:$/u, '') : ''
    return {
      name,
      facts: lines.slice(name ? 1 : 0).map((line) => {
        const link = line.querySelector('a')
        const { label, value } = factOf(wordsOf(line))
        return { label, value, href: link && plainLink(link) ? link.href : '' }
      }),
    }
  })
}

/** The links and buttons of a card, without the one that unfolds its details. */
function linksOf(card: HTMLElement): PageLink[] {
  return all(card, ':scope > .action_wrap > :not(.expand)').flatMap((element) => {
    if (element instanceof HTMLAnchorElement) {
      const link = pageLink(element)
      return link ? [link] : []
    }
    const label = element.getAttribute('value') ?? wordsOf(element)
    if (!label || !element.matches('button, input[type="button"]')) return []
    return [{ label, note: element.title, href: '', press: press(element), current: false }]
  })
}

function readAction(form: HTMLFormElement): Action | null {
  const select = form.querySelector<HTMLSelectElement>('select#subaction')
  const run = form.querySelector<HTMLInputElement>('input[type="submit"][name="useaction"]')
  if (!select || !run) return null
  return {
    choices: Array.from(select.options, (option) => ({
      value: option.value,
      label: wordsOf(option),
      note: option.title.trim(),
    })),
    chosen: () => select.value,
    choose(value) {
      if (select.value !== value) fill(select, value)
    },
    run: { label: run.value, enabled: !run.disabled, press: press(run) },
  }
}

/**
 * Reads the Equipment page: the body figure, the gear and the action form. Refuses it when a card
 * or a slot can't be read or the floor is missing.
 */
export function bindEquipment(column: HTMLElement): ScreenBinding | null {
  const root = column.querySelector<HTMLElement>(':scope > .cockpit_layout')
  const figure = root?.querySelector<HTMLElement>('#itemsFitoutContainer .fitout_container')
  const form = root?.querySelector<HTMLFormElement>('form#pv_form')
  // Party has the same figure and other pages the same form, so the hidden action field decides.
  const mine = form?.querySelector('input[type="hidden"][name="action"][value="Equipment"]')
  if (!root || !figure || !form || !mine) return null
  const key = localKeys()
  // The game's answer to the last action. It stays on the page when it contains a control.
  const flash = column.querySelector<HTMLElement>(':scope > #flashmsgArea')
  const plain = () => !flash?.querySelector('a, button, input, select, form')
  const covered = plain() ? flash : null

  function readCard(card: HTMLElement, seats: ReadonlyMap<string, number>): Gear | null {
    const id = card.dataset.entityid
    const wrap = card.querySelector<HTMLElement>(':scope > .drag_item.image_wrap')
    const facts = card.querySelector<HTMLElement>(':scope > .desc_wrap')
    const panel = card.querySelector(':scope > .expand_wrap')
    // While the player edits a name on the original page, only the folded part still has it.
    const [first, second, ...others] = facts ? all(facts, ':scope > p') : []
    const name = wordsOf(first) || wordsOf(panel?.querySelector(':scope > .desc_wrap strong'))
    if (!id || !wrap || !second || !name) return null
    const picture = wrap.querySelector('img')
    const rules = second.querySelector<HTMLAnchorElement>('a[href]')
    const shell = card.closest<HTMLElement>('.item_box_wrap')
    const gear = { worn: '', owner: '' }
    // The count under the picture and the icons beside the checkbox are facts too.
    const lines = [
      wordsOf(wrap),
      ...all<HTMLImageElement>(card, ':scope > .check_wrap img').map((mark) => mark.title),
      wordsOf(card.querySelector(':scope > .check_wrap')),
    ]
    for (const line of others.flatMap(linesOf)) {
      const { label, value } = factOf(line)
      const worn = /^equipped to (.+)$/iu.exec(line)?.[1]
      if (worn) gear.worn = worn
      else if (label.toLowerCase() === 'owner') gear.owner = value
      else lines.push(line)
    }
    const stats = readStats(panel)
    const stat = (label: string) =>
      stats.flatMap((group) => group.facts).find((fact) => fact.label === label)?.value
    const [weight, volume] = all(panel ?? card, ':scope > .desc_wrap > coloured-status-bar3').map(
      readLoad,
    )
    return {
      key: key(id),
      name,
      type: wordsOf(second),
      rules: rules && plainLink(rules) ? rules.href : '',
      section: wordsOf(card.closest('.ui-filter-section')?.querySelector('h2 > span')),
      worn: gear.worn,
      seat: seats.get(id) ?? null,
      owner: gear.owner,
      lines: lines.filter(Boolean),
      fits: codesOf(wrap),
      weight: sizeOf(stat('Weight')),
      volume: sizeOf(stat('Volume')),
      container: card.classList.contains('drop_container'),
      holds: weight && volume ? { weight, volume } : null,
      stats,
      flavor: wordsOf(panel?.querySelector(':scope > .flavor')),
      links: linksOf(card),
      check: checkOf(card),
      paint: painterOf(picture, true),
      pick: press(picture ?? wrap),
      words: shell?.dataset.searchtext ?? '',
    }
  }

  /** An item that is worn but has no card in the list. Only the figure describes it. */
  function stray(picture: HTMLImageElement, id: string, type: string, seat: number): Gear {
    return {
      key: key(id),
      name: type,
      type,
      rules: '',
      section: '',
      worn: '',
      seat,
      owner: '',
      lines: [],
      fits: codesOf(picture),
      weight: null,
      volume: null,
      container: picture.classList.contains('drop_container'),
      holds: null,
      stats: [],
      flavor: '',
      links: [],
      check: null,
      paint: painterOf(picture, true),
      pick: press(picture),
      words: '',
    }
  }

  function read(): EquipmentModel | null {
    if (!root?.isConnected || !figure?.isConnected || !form?.isConnected) return null
    if (covered && !plain()) return null
    const pictures = all<HTMLImageElement>(figure, 'img.drag_equipped_item')
    const seats = new Map(
      pictures.map((picture) => [picture.dataset.entityid ?? '', Number(picture.dataset.slot)]),
    )
    const cards = all(form, '.item_box_wrap > .item_box')
    const gear = cards.map((card) => readCard(card, seats)).filter((item) => !!item)
    // Refuse the page instead of leaving out an item that can't be read.
    if (gear.length !== all(form, '.item_box_wrap').length) return null

    const slots: Slot[] = []
    for (const picture of pictures) {
      // The title is “Belt - Field Lamp”: the slot, then the type of the item in it.
      const [, name, type] = /^(.+?) - (.+)$/u.exec(picture.title.trim()) ?? []
      const id = picture.dataset.entityid
      const code = Number(picture.dataset.slot)
      if (!name || !type || !id || !code) return null
      const worn = gear.find((item) => item.key === key(id)) ?? stray(picture, id, type, code)
      slots.push({ code, name, gear: worn, outline: null, locked: '', press: press(picture) })
    }
    for (const place of all(figure, '[id^="open_slot_"]')) {
      const [, name, state, reason = ''] =
        /^(.+?) - (Empty|Locked)(?: \((.+)\))?$/u.exec(place.title.trim()) ?? []
      const code = Number(place.id.slice('open_slot_'.length))
      if (!name || !code) return null
      const open = state === 'Empty' && place.classList.contains('drop_slot')
      slots.push({
        code,
        name,
        gear: null,
        outline: outlineOf(place),
        locked: open ? '' : reason || 'Locked',
        press: open ? press(place) : () => undefined,
      })
    }
    const floor = root.querySelector<HTMLElement>('#drop_ground')
    if (!slots.length || !floor) return null

    const rows = all(root, '#itemsFitoutContainer .fitout_info_container tr').map((row) => ({
      label: wordsOf(row.querySelector('th')).replace(/:$/u, ''),
      cell: row.querySelector('td'),
    }))
    const loadOf = (label: string) => readLoad(rows.find((row) => row.label === label)?.cell)
    const party = root.querySelector('#cockpit_party_info')
    const viewpoint = form.querySelector<HTMLInputElement>('input[name="viewpoint"]')?.value
    const owners = all<HTMLInputElement>(form, '[data-filter="owner"] label > input')
    return {
      title: 'Equipment',
      place: [],
      notice: noticeIn(covered),
      nav: readPageNav(root),
      wearer: wordsOf(owners.find(({ value }) => value === viewpoint)?.parentElement),
      weight: loadOf('Weight'),
      volume: loadOf('Volume'),
      facts: [
        ...rows
          .filter(({ cell }) => !readMeter(cell))
          .map(({ label, cell }) => ({ label, value: wordsOf(cell) })),
        { label: party?.querySelector('img')?.title ?? '', value: wordsOf(party) },
      ].filter(({ label, value }) => label && value),
      slots,
      gear,
      floor: { label: wordsOf(floor), enabled: true, press: press(floor) },
      offers: all(figure.parentElement ?? figure, '.drop_container_fitout a')
        .map((link) => controlOf(link, link.querySelector('input')?.value))
        .filter((offer) => !!offer),
      action: readAction(form),
      watch(changed) {
        // The page can answer a check with more checks, so read again after its own listeners.
        const listen = () => {
          changed()
          setTimeout(changed)
        }
        form.addEventListener('change', listen)
        return () => form.removeEventListener('change', listen)
      },
    }
  }
  return { root, also: covered ? [covered] : [], read }
}
