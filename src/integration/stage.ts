import type { Changes } from './dom'
import { tones, type Mark, type Shape } from './shape'

const ns = 'http://www.w3.org/2000/svg'

function outline([x, y, width, height, radius]: Mark): string {
  const r = Math.min(radius, width / 2, height / 2)
  const [w, h] = [width - 2 * r, height - 2 * r]
  if (!r) return `M${x} ${y}h${width}v${height}h${-width}z`
  const turn = (right: number, down: number) => `a${r} ${r} 0 0 1 ${right} ${down}`
  return `M${x + r} ${y}h${w}${turn(r, r)}v${h}${turn(-r, r)}h${-w}${turn(-r, -r)}v${-h}${turn(r, -r)}z`
}

/** One path for each tone, so that a screen with hundreds of boxes stays cheap. */
function drawMarks({ marks }: Picture): SVGSVGElement {
  const svg = document.createElementNS(ns, 'svg')
  for (const tone of [tones.area, 0, 1, 2, tones.deepest, tones.picture, tones.text]) {
    const same = marks.filter((mark) => mark[5] === tone)
    if (!same.length) continue
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', same.map(outline).join(''))
    path.dataset.tone = String(tone)
    svg.append(path)
  }
  return svg
}

type Picture = Pick<Shape, 'left' | 'top' | 'native' | 'marks'>

export interface Stage {
  readonly host: HTMLElement
  /** Shows the skeleton. `drift` is the way it moves in, in pixels from above or below. */
  show: (shape: Picture, drift?: number) => void
  /** Ends every movement, except for the light that runs all the time. */
  finish: () => void
}

const px = (value: number) => `${Math.round(value)}px`

/**
 * A layer over the content of the page, below the bar and beside the rail. At first it only dims
 * what the player leaves. It never takes a press, so the page under it stays usable.
 */
export function openStage(changes: Changes, bar?: Element | null, column?: Element | null): Stage {
  const host = changes.own(document.createElement('meridian-stage'))
  host.setAttribute('aria-hidden', 'true')
  const frame = column?.getBoundingClientRect()
  const left = frame ? Math.max(0, frame.left) : 0
  function place(across: number, down: number) {
    host.style.setProperty('--m-left', px(across))
    host.style.setProperty('--m-top', px(down))
  }
  place(left, 50)
  // On a page that is scrolled down, the bar is out of sight.
  if (bar) host.style.setProperty('--m-edge', px(Math.max(0, bar.getBoundingClientRect().bottom)))
  // Both pages show the light at the same point of its way.
  host.style.setProperty('--m-phase', `${-(Date.now() % 1600)}ms`)
  document.documentElement.append(host)
  return {
    host,
    show(shape, drift = 0) {
      place(shape.left, shape.top)
      if (!bar) host.style.setProperty('--m-edge', px(shape.top))
      host.style.setProperty('--m-drift', px(drift))
      host.toggleAttribute('data-meridian-native', shape.native)
      host.replaceChildren(drawMarks(shape))
      host.setAttribute('data-meridian-shown', '')
    },
    finish() {
      for (const animation of host.getAnimations({ subtree: true }))
        if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish()
    },
  }
}

/** Looks in the page and in all of Meridian's shadow roots. */
function findAll<T extends Element>(selector: string, root: ParentNode = document): T[] {
  const hosts = Array.from(root.querySelectorAll('[data-meridian-owned]'))
  return [
    ...root.querySelectorAll<T>(selector),
    ...hosts.flatMap(({ shadowRoot }) => (shadowRoot ? findAll<T>(selector, shadowRoot) : [])),
  ]
}

/** Open panels lie above everything else, also above the skeleton. The game's own ones stay. */
export function closePanels(): void {
  for (const panel of findAll<HTMLElement>('dialog[open], [popover]')) {
    if (!(panel.getRootNode() instanceof ShadowRoot)) continue
    // Asked like with Escape, the panel closes by itself and knows that it is closed.
    if (panel instanceof HTMLDialogElement) panel.dispatchEvent(new Event('cancel'))
    else if (panel.matches(':popover-open')) panel.hidePopover()
  }
}

/** The entries whose code appears only once. Two pictures alike could be two different things. */
function single<T>(entries: readonly (readonly [code: number, value: T])[]): Map<number, T> {
  const seen = new Map<number, T>()
  const twice = new Set<number>()
  for (const [code, value] of entries) {
    if (seen.has(code)) twice.add(code)
    seen.set(code, value)
  }
  for (const code of twice) seen.delete(code)
  return seen
}

const most = 8

/** A picture that is on this page and on the next one moves to its new place. */
export function carryPictures({ host }: Stage, shape: Shape, changes: Changes): void {
  if (!window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) return
  const here = single(
    findAll<HTMLCanvasElement>('canvas[data-meridian-art]').flatMap((canvas) => {
      const box = canvas.getBoundingClientRect()
      const seen = box.width && box.bottom > 0 && box.top < innerHeight && canvas.width > 1
      return seen ? [[Number(canvas.dataset.meridianArt), { canvas, box }] as const] : []
    }),
  )
  const there = single(
    shape.marks.flatMap((mark) => (mark[6] === undefined ? [] : [[mark[6], mark] as const])),
  )
  const pairs = [...there].flatMap(([code, mark]) => {
    const from = here.get(code)
    return from ? [{ ...from, mark }] : []
  })
  for (const { canvas, box, mark } of pairs.slice(0, most)) {
    const [x, y, width, height, radius] = mark
    const copy = document.createElement('canvas')
    copy.width = canvas.width
    copy.height = canvas.height
    copy.getContext('2d')?.drawImage(canvas, 0, 0)
    Object.assign(copy.style, {
      left: px(x),
      top: px(y),
      width: px(width),
      height: px(height),
      borderRadius: px(radius),
    })
    host.append(copy)
    changes.mark(canvas, 'carried')
    const scale = Math.min(box.width / width, box.height / height)
    const across = box.x + box.width / 2 - (x + width / 2)
    const down = box.y + box.height / 2 - (y + height / 2)
    copy.animate(
      [{ transform: `translate(${across}px, ${down}px) scale(${scale})` }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    )
  }
}
