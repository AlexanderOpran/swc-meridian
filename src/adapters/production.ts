import type {
  Abort,
  Field,
  Flow,
  Need,
  ProductionModel,
  Project,
  ProjectForm,
  Store,
} from '../features/production/model'
import { painterOf } from '../integration/paint'
import type { ScreenBinding } from '../integration/screens'
import {
  controlOf,
  controlsIn,
  fill,
  localKeys,
  noticeOf,
  partsOf,
  placeChain,
  wordsOf,
} from './controls'
import { plainLink } from './navigation'

// The markup is fictional and follows the public rules: up to 20 projects, with pause, resume and
// abort. The rows, the percentage and the list of materials are unverified.
const { part, parts, words } = partsOf('prod')

const flows = ['running', 'paused', 'halted', 'aborting', 'idle'] as const satisfies Flow[]

/** Splits “1,240 kg” into a number and its unit. */
function quantityOf(text: string): { amount: number; unit: string } | null {
  const [, figure = '', unit = ''] = /^(\d[\d,]*(?:\.\d+)?)\s*(\S*)$/u.exec(text) ?? []
  const amount = Number(figure.replaceAll(',', ''))
  return figure && Number.isFinite(amount) ? { amount, unit } : null
}

function shareOf(text: string): number | null {
  const share = Number(/^(\d{1,3}(?:\.\d+)?)\s*%$/u.exec(text)?.[1] ?? Number.NaN)
  return share >= 0 && share <= 100 ? share : null
}

/** Null when one amount can't be read, because an incomplete list of materials would mislead. */
function readNeeds(root: Element): Need[] | null {
  // Only the materials of the row itself, not those of a form inside it.
  const own = parts(root, 'need').filter((element) => {
    const form = element.closest('form')
    return !form || form === root || !root.contains(form)
  })
  const needs = own.map((element) => {
    const name = words(element, 'need-name')
    const quantity = quantityOf(words(element, 'need-amount'))
    return name && quantity ? { name, amount: quantity.amount, unit: quantity.unit } : null
  })
  return needs.every((need) => need !== null) ? needs : null
}

function readField(element: HTMLElement): Field | null {
  const label = words(element, 'field-name')
  const inputs = element.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')
  const input = inputs[0]
  if (!label || !input || inputs.length > 1) return null
  const choice = input instanceof HTMLSelectElement
  if (choice ? input.multiple : input.type !== 'number') return null
  const bound = (name: 'min' | 'max') => {
    const value = input.getAttribute(name)
    return value && Number.isFinite(Number(value)) ? Number(value) : null
  }
  return {
    label,
    kind: choice ? 'choice' : 'number',
    get value() {
      return input.value
    },
    least: bound('min'),
    most: bound('max'),
    options: choice
      ? Array.from(input.options, (option) => ({ value: option.value, label: wordsOf(option) }))
      : [],
    enabled: !input.matches(':disabled'),
    get problem() {
      if (!input.willValidate || input.validity.valid || input.form?.noValidate) return ''
      const [least, most] = [bound('min'), bound('max')]
      return least === null || most === null || !input.value
        ? `${label}: ${input.validationMessage || 'needs a value'}`
        : `${label} can be ${least} to ${most}`
    },
    write: (value) => {
      fill(input, value)
    },
  }
}

/**
 * Reads a form. Null when it has a control that the screen doesn't
 * show, because saving would send it unseen.
 */
function readForm(form: HTMLFormElement): ProjectForm | null {
  const fields = parts(form, 'field').map(readField)
  const known = fields.filter((field): field is Field => !!field)
  const save = controlOf(part(form, 'save'))
  const cancel = controlOf(part(form, 'cancel'))
  const needs = readNeeds(form)
  if (!save || !needs || controlsIn(form).length !== known.length + (cancel ? 2 : 1)) return null
  return { fields: known, takes: words(form, 'takes'), needs, save, cancel }
}

/**
 * Null when the page offers no abort. Undefined when it asks something that the screen can't show.
 */
function readAbort(root: Element): Abort | null | undefined {
  const section = part(root, 'abort')
  if (!section) return null
  const control = controlOf(part(section, 'abort-press'))
  if (!control) return undefined
  const asking = part(section, 'confirm')
  if (!asking) return { control, question: null }
  const text = words(asking, 'question')
  const yes = controlOf(part(asking, 'yes'))
  const no = controlOf(part(asking, 'no'))
  return text && yes && no ? { control, question: { text, yes, no } } : undefined
}

/**
 * Reads the fictional Production page. Refuses it when a
 * project, a form or an amount can't be read.
 */
export function bindProduction(column: HTMLElement): ScreenBinding | null {
  const roots = column.querySelectorAll<HTMLElement>(':scope > .production-page')
  const root = roots[0]
  if (!root || roots.length > 1) return null
  const key = localKeys()

  function readProject(element: HTMLElement): Project | null {
    const { id } = element.dataset
    const name = words(element, 'name')
    const quantity = words(element, 'quantity')
    const form = part<HTMLFormElement>(element, 'form')
    const known = form && readForm(form)
    const needs = readNeeds(element)
    if (!id || !name || !quantity || !needs || (form && !known)) return null
    const art = element.querySelector('img')
    return {
      key: key(id),
      name,
      quantity,
      workers: words(element, 'workers'),
      share: shareOf(words(element, 'share')),
      due: words(element, 'due'),
      remaining: words(element, 'remaining'),
      takes: words(element, 'takes'),
      needs,
      paint: painterOf(art),
      earlier: controlOf(part(element, 'earlier')),
      later: controlOf(part(element, 'later')),
      edit: controlOf(part(element, 'edit')),
      remove: controlOf(part(element, 'delete')),
      form: known,
    }
  }

  function readStores(page: Element, asked: readonly Need[]): Store[] | null {
    const listed = parts(page, 'store').map((element) => {
      const name = words(element, 'store-name')
      const held = quantityOf(words(element, 'store-held'))
      return name && held ? { name, held: held.amount, unit: held.unit } : null
    })
    if (!listed.every((store) => store !== null)) return null
    // Two units for the same material can't be compared, so the page is refused.
    const units = new Map(listed.map(({ name, unit }) => [name, unit]))
    if (asked.some(({ name, unit }) => unit && (units.get(name) || unit) !== unit)) return null
    const others = new Set(asked.map((need) => need.name))
    for (const { name } of listed) others.delete(name)
    return [...listed, ...Array.from(others, (name) => ({ name, held: null, unit: '' }))]
  }

  function read(): ProductionModel | null {
    if (!root?.isConnected) return null
    const line = part(root, 'line')
    const flow = flows.find((name) => line?.classList.contains(name))
    const status = line ? words(line, 'status') : ''
    if (!line || !flow || !status) return null
    const abort = readAbort(line)
    const projects = parts(root, 'project').map(readProject)
    const form = part<HTMLFormElement>(root, 'add')
    const add = form && readForm(form)
    const all = projects.filter((project): project is Project => !!project)
    if (abort === undefined || all.length !== projects.length || (form && !add)) return null
    // An idle line has no projects, and any other state has at least one.
    if (!all.length !== (flow === 'idle')) return null
    const stores = readStores(root, [
      ...all.flatMap((project) => project.needs),
      ...(add?.needs ?? []),
    ])
    if (!stores) return null
    const link = root.querySelector<HTMLAnchorElement>('a.prod-link[href]')
    const [front = null, ...queue] = all
    return {
      title: 'Production',
      place: placeChain(part(root, 'location')),
      notice: noticeOf(part(root, 'answer')),
      flow,
      status,
      reason: noticeOf(part(line, 'reason')),
      turn: controlOf(part(line, 'turn')),
      abort,
      front,
      queue,
      count: words(root, 'count'),
      crew: words(root, 'crew'),
      stores,
      add,
      full: words(root, 'full'),
      materials: link && plainLink(link) ? { label: wordsOf(link), href: link.href } : null,
    }
  }
  return { root, read }
}
