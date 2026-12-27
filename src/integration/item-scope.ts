import { selectionNotices } from '../adapters/items'
import { type Changes, symbol } from './dom'

/** Keep the game's exact selection notice beside the controls it affects.
 * Never infer a global total from the checkboxes on this page. */
export function selectionScope(
  form: HTMLFormElement,
  changes: Changes,
  onNoticeChange: () => void,
  compare: (opener: HTMLButtonElement) => void,
) {
  const panel = form.querySelector(':scope > .inventory_action_pane')
  const notices = selectionNotices(form)
  const { signal } = changes.abort
  const summary = changes.own(document.createElement('div'))
  changes.mark(summary, 'item-scope')
  const count = document.createElement('span')
  const inspectSet = document.createElement('button')
  inspectSet.type = 'button'
  inspectSet.hidden = true
  inspectSet.append(symbol('compare', 16), 'Compare')
  inspectSet.addEventListener(
    'click',
    (event) => {
      event.stopPropagation()
      compare(inspectSet)
    },
    { signal },
  )
  const message = document.createElement('span')
  const returnToNotice = document.createElement('button')
  summary.hidden = true
  returnToNotice.type = 'button'
  returnToNotice.textContent = 'Review game notice'
  message.append(symbol('warning', 17), document.createTextNode(''))
  summary.append(count, message, returnToNotice, inspectSet)
  panel?.prepend(summary)

  let selected = 0
  let hidden = 0
  let interactive: HTMLElement | null = null
  returnToNotice.addEventListener(
    'click',
    (event) => {
      event.stopPropagation()
      interactive?.focus()
    },
    { signal },
  )

  const render = () => {
    const active = notices
      .map(({ element, text }) => ({ element, text: text() }))
      .filter((notice) => notice.text.length > 0)
    const text = active.map((notice) => notice.text).join(' ')
    interactive = null
    for (const { element } of active) {
      interactive =
        Array.from(
          element.querySelectorAll<HTMLElement>(
            'a[href], button:enabled, input:enabled, select:enabled',
          ),
        ).find((target) => target.checkVisibility()) ?? null
      if (interactive) break
    }
    returnToNotice.hidden = !interactive
    summary.hidden = !selected && !hidden && !text
    message.hidden = !text
    if (message.lastChild) message.lastChild.textContent = text
  }

  const observer = new MutationObserver(() => {
    render()
    // A native bulk action can set checked properties without firing change events.
    onNoticeChange()
  })
  for (const { element } of notices) {
    observer.observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'hidden', 'style', 'aria-hidden', 'disabled'],
    })
  }
  signal.addEventListener('abort', () => observer.disconnect(), { once: true })
  render()
  return (checked: number, concealed: number) => {
    if (checked === selected && concealed === hidden && count.textContent) return
    selected = checked
    hidden = concealed
    inspectSet.hidden = checked < 2
    inspectSet.setAttribute('aria-label', 'Compare ' + checked + ' visible items')
    count.textContent = hidden
      ? `${selected} selected here · ${hidden} more checked in hidden rows`
      : `${selected} selected on this page`
    summary.hidden = !selected && !hidden && message.hidden
  }
}
