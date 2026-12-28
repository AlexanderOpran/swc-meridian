import { includeStudies } from '../build-mode'

/**
 * The parts of the page frame. A change elsewhere, such as a new table in an
 * announcement, doesn't rebuild the interface.
 */
const frameClasses = [
  'swc-grid',
  'swc-content',
  'swc-content-rightmenu',
  'swc-content-left',
  'swc_header',
  'header_spacer_minwidth',
  'header_topmenu',
  'header_header',
  'header_alertcontainer',
  'menuswapper',
  'menucontentarea',
]
const frameParts = frameClasses.map((name) => '.' + name).join(', ')
const layoutClasses = new Set([
  ...frameClasses,
  'inventory',
  'inventory_list_table',
  'inventory_header',
  'inventory_middle',
  'inventory_select',
  'inventory_action_pane',
])
const tabs = '#inventory-form > .inventory_header .inventory_middle'
const anchors = frameParts + ', div.inventory, form#inventory-form, input[type="password"]'

function identityChanged(target: Element, previous: string | null) {
  const before = (previous ?? '').split(/\s+/)
  return (
    before.some((name) => layoutClasses.has(name) && !target.classList.contains(name)) ||
    Array.from(target.classList).some((name) => layoutClasses.has(name) && !before.includes(name))
  )
}

function contains(node: Node, selector: string) {
  return node instanceof Element && (node.matches(selector) || !!node.querySelector(selector))
}

/**
 * True when only the range beside the tabs changed, such as “[ 1 - 15 ]”. Every filter changes it,
 * and it doesn't tell whose inventory this is.
 */
function onlyRange({ attributeName }: MutationRecord, target: Element, nodes: readonly Node[]) {
  const part = target.closest(tabs + ' > *')
  return (
    !attributeName &&
    !!part &&
    !part.matches('a, :has(a)') &&
    nodes.every((node) => node.nodeType === Node.TEXT_NODE)
  )
}

/** True when a change to the page means that everything has to be read and mounted again. */
export function needsRebuild(
  record: MutationRecord,
  table: HTMLTableElement | undefined,
  fleetExample: boolean,
  /** Whether the inventory on the page can be read now. */
  readable: () => boolean,
): boolean {
  const { attributeName, oldValue } = record
  const target = record.target instanceof Element ? record.target : record.target.parentElement
  if (!target || (attributeName && target.getAttribute(attributeName) === oldValue)) return false
  if (
    attributeName === 'type' &&
    target instanceof HTMLInputElement &&
    (target.type === 'password' || oldValue?.toLowerCase() === 'password')
  )
    return true
  const nodes = [...record.addedNodes, ...record.removedNodes]
  // A sign-in field can also appear inside the active table.
  if (table?.contains(target)) return nodes.some((node) => contains(node, 'input[type="password"]'))
  if (attributeName === 'class' && identityChanged(target, oldValue)) return true
  if (
    attributeName === 'id' &&
    target instanceof HTMLFormElement &&
    (oldValue === 'inventory-form' || target.id === 'inventory-form')
  )
    return true
  if (
    (attributeName === 'hidden' || attributeName === 'inert') &&
    (target.matches(frameParts) || target.querySelector('div.swc-grid.swc-content'))
  )
    return true

  // The items adapter handles changes inside its table. Without a table, an unfinished update may
  // become readable. Rows of another inventory never do.
  if (!table && target.closest('#inventory-form > table')) return readable()
  if (table && onlyRange(record, target, nodes)) return !readable()
  if (
    target.closest(tabs) ||
    (record.type === 'childList' && target.closest('#inventory-form > .inventory_header')) ||
    (target.matches('#inventory-form') && record.type === 'childList') ||
    (target.matches('#inventory-form > .inventory_action_pane') &&
      [...record.removedNodes].some(
        (node) => node instanceof Element && node.hasAttribute('data-meridian-item-scope'),
      ))
  )
    return true
  if (nodes.some((node) => contains(node, anchors))) return true

  // The fictional fleet page has a different structure.
  if (!includeStudies || !fleetExample) return false
  return (
    !!target.closest('nav[aria-label="Game" i], main > h1') ||
    (attributeName === 'aria-label' &&
      target.matches('nav') &&
      oldValue?.toLowerCase() === 'game') ||
    (!table && !!target.closest('main > form > table')) ||
    (target.matches('main > form') && nodes.some((node) => node instanceof HTMLTableElement)) ||
    (target.matches('main') &&
      nodes.some((node) => node instanceof Element && node.matches('h1, form'))) ||
    nodes.some((node) => contains(node, 'main, nav[aria-label="Game" i]'))
  )
}
