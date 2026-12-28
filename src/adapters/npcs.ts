import type { Npc, NpcGroup, NpcsModel, Place } from '../features/npcs/model'
import type { Load } from '../features/screens/load'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import { concealed, localKeys, measure, noticeIn, wordsOf } from './controls'
import { pageLink, readLinkRow } from './page-nav'
import { linesOf, readMeter } from './swc'

/** This page names the places but leaves out the codes that Equipment has for them. */
const codes: Readonly<Record<string, number>> = {
  head: 1,
  back: 2,
  chest: 4,
  secondary: 8,
  primary: 16,
  belt: 32,
  cloak: 64,
  'utility #1': 128,
  'utility #2': 256,
  'secondary dual': 512,
  'primary dual': 1024,
  'cybernetic implant': 2048,
  'lower body': 8192,
  'custom #1': 16384,
  'custom #2': 32768,
}

const all = <T extends HTMLElement>(root: ParentNode, selector: string) =>
  Array.from(root.querySelectorAll<T>(selector))

/** Reads “22.8 kg / 70 kg” from the text of the bar, because its attributes count in tons. */
function readLoad(root: Element | null | undefined): Load | null {
  const [now = '', max = '', ...more] = readMeter(root)?.text.split('/') ?? []
  const load = { now: measure(now), max: measure(max) }
  return load.now === null || load.max === null || more.length
    ? null
    : { now: load.now, max: load.max }
}

/** Why a place is locked. The page writes it on the lock, which comes before the place. */
function lockOf(place: HTMLElement): string {
  let at = place.previousElementSibling
  while (at?.matches('img.slot')) at = at.previousElementSibling
  return at instanceof HTMLImageElement && at.matches('.item_lock') ? at.title.trim() : ''
}

/** A title such as “Chest - Combat Armour”, “Back - Empty” or “Primary Dual - Locked”. */
function readPlace(element: HTMLElement): Place | null {
  const [, name = '', state = ''] = /^(.+?) - (.+)$/u.exec(element.title.trim()) ?? []
  if (!name) return null
  const open = element.id.startsWith('open_slot_')
  const place = { code: codes[name.toLowerCase()] ?? 0, name, type: '', paint: null, locked: '' }
  if (open) return { ...place, locked: state === 'Empty' ? '' : lockOf(element) || state }
  return element instanceof HTMLImageElement
    ? { ...place, type: state, paint: painterOf(element, true) }
    : null
}

function readNpc(box: HTMLElement, key: (id: string) => number): Npc | null {
  const id = box.dataset.uid
  const [portrait, facts, ...others] = all<HTMLTableCellElement>(box, ':scope > table td')
  const body = box.querySelector('.fitout_container')
  const text = facts?.querySelector('p')
  if (!id || !portrait || !text || !body || others.length) return null
  const picture = portrait.querySelector('img')
  const links = all<HTMLAnchorElement>(text, 'a[href]')
  const [title] = links
  const name = wordsOf(text.querySelector('b')) || picture?.title.trim()
  if (!name || !title) return null

  const slots = all(body, 'img.item_slot:not(.item_lock), [id^="open_slot_"]').map(readPlace)
  const places = slots.filter((place) => place !== null)
  if (!places.length || places.length !== slots.length) return null

  // The second line is the race, which links to its rules, and the job.
  const [, line = ''] = linesOf(text)
  const kind = /^(?:manage|view)\b/iu.test(line) ? '' : line
  const race = links.find((link) => link !== title && kind.startsWith(wordsOf(link)))
  const rows = all(box, '.fitout_info_container tr').map((row) => ({
    label: wordsOf(row.querySelector('th')).replace(/:$/u, ''),
    cell: row.querySelector('td'),
  }))
  const load = (label: string) =>
    readLoad(rows.find((row) => row.label.toLowerCase() === label)?.cell)
  const steps = links
    .filter((link) => link !== title && link !== race)
    .map((link) => pageLink(link))
    .filter((link) => link !== null)
  const manage = steps.find(({ label }) => /^manage\b/iu.test(label)) ?? pageLink(title)
  return {
    key: key(id),
    name,
    kind,
    art: painterOf(picture),
    // The game names its portraits by gender, such as “npc_f1.jpg”.
    figure: /\bnpc_f\d/iu.test(picture?.src ?? '') ? 'woman' : 'man',
    places,
    weight: load('weight'),
    volume: load('volume'),
    facts: rows.flatMap(({ label, cell }) =>
      label && !/^(?:weight|volume)$/iu.test(label) && wordsOf(cell)
        ? [{ label, value: wordsOf(cell) }]
        : [],
    ),
    manage,
    links: steps.filter((step) => step !== manage),
  }
}

/** Reads NPC Control. Refuses it when one NPC or one place can't be read. */
export function bindNpcs(column: HTMLElement): ScreenBinding | null {
  const main = column.querySelector<HTMLElement>(':scope > .tablecell > #mainView')
  const root = main?.parentElement
  const tabs = column.querySelector<HTMLElement>(':scope > .horizontal-menu')
  const heading = main?.querySelector(':scope > h2.fancy')
  if (!main || !root || !tabs || !/^npcs\b/iu.test(wordsOf(heading))) return null
  const key = localKeys()
  const flash = column.querySelector<HTMLElement>(':scope > #flashmsgArea')

  function readGroups(area: HTMLElement): NpcGroup[] | null {
    const groups: { name: string; npcs: Npc[]; words: string[] }[] = []
    for (const part of area.childNodes) {
      if (!(part instanceof HTMLElement)) {
        // Words without an element around them have no place on the screen.
        if (part.nodeType === Node.TEXT_NODE && part.textContent?.trim()) return null
        continue
      }
      if (part.matches('script, style, br') || concealed(part)) continue
      if (part.matches('h2')) {
        groups.push({ name: wordsOf(part), npcs: [], words: [] })
        continue
      }
      const group = groups.at(-1)
      if (!group) return null
      const boxes = all(part, ':scope > .item_box')
      const npcs = boxes.map((box) => readNpc(box, key)).filter((npc) => npc !== null)
      if (
        npcs.length !== boxes.length ||
        boxes.length !== part.querySelectorAll('.item_box').length
      )
        return null
      // Without NPCs, only plain words may stand here.
      if (!boxes.length && part.querySelector('a, button, input, select, img')) return null
      group.npcs.push(...npcs)
      if (!boxes.length) group.words.push(...linesOf(part))
    }
    return groups
  }

  function read(): NpcsModel | null {
    if (!main?.isConnected || !tabs) return null
    const groups = readGroups(main)
    if (!groups) return null
    return {
      title: 'NPC Control',
      place: [],
      notice: noticeIn(flash),
      nav: readLinkRow(tabs.querySelectorAll<HTMLAnchorElement>('a[href]')),
      groups,
    }
  }
  return { root, also: [tabs, ...(flash ? [flash] : [])], read }
}
