// Both functions are serialized, so they can't use anything from outside. The loader imports only
// the extension's own bundle, never a URL or code from the page.
export function installReviewLoader(bundle: string, stamp: string) {
  const root = document.documentElement
  let busy = false
  let last = -Infinity

  /** Resolves when the imported build has drawn its screen, or has failed to. */
  function load() {
    return new Promise<void>((resolve) => {
      const { scrollX: left, scrollY: top } = window
      const timeout = window.setTimeout(failed, 5000)

      function end(result: string) {
        root.removeEventListener('meridian:mounted', finish)
        window.clearTimeout(timeout)
        busy = false
        root.dispatchEvent(new Event(result))
        resolve()
      }

      function finish() {
        window.scrollTo({ left, top, behavior: 'instant' })
        end('meridian:reviewed')
      }

      function failed() {
        end('meridian:review-failed')
      }

      root.addEventListener('meridian:mounted', finish)
      import(/* @vite-ignore */ bundle + '?revision=' + crypto.randomUUID()).catch(failed)
    })
  }

  function apply() {
    if (busy || performance.now() - last < 500) return
    busy = true
    last = performance.now()
    // The previous picture stays until the new build is ready, so the game's page never shows.
    const swap = document.startViewTransition(load)
    // A hidden tab changes without a transition.
    swap.ready.catch(() => undefined)
  }

  /** Chromium starts the build it knew when the extension was last reloaded. */
  async function renew() {
    const response = await fetch(stamp, { cache: 'no-store' })
    const newest = await response.text()
    if (root.dataset.meridianBuild !== newest.trim()) apply()
  }

  root.dataset.meridianReview = '1'
  root.addEventListener('meridian:update', apply)
  // Only after the first build has drawn its screen, so that the page is covered until then.
  root.addEventListener('meridian:mounted', () => void renew().catch(() => undefined), {
    once: true,
  })
}

// Runs in the approved tab through the named Playwright session. It returns a fixed word for the
// result, never the address, page content or account details.
export async function requestReview(revision: string, origin: string, inspectOnly = false) {
  const root = document.documentElement
  const equipment =
    location.pathname === '/members/position/' && location.search === '?action=Equipment'
  const items =
    location.pathname === '/members/inventory2/' &&
    (!location.search || /^\?entityType=\d{1,10}$/.test(location.search))
  if (
    window.top !== window ||
    window.length ||
    location.origin !== origin ||
    (!items && !equipment) ||
    location.href !== origin + location.pathname + location.search ||
    document.querySelector(
      'input[type="password"], form[action*="login" i], form[action*="signin" i], form[action*="sign-in" i], frame, iframe',
    )
  )
    return 'wrong-screen'
  if (equipment) {
    const sources = document.querySelectorAll<HTMLAnchorElement>(
      '.swc-grid.swc-content > .swc-content-rightmenu > .menucontentarea > .rightmenuheader > ul.menu > li > a[href]',
    )
    const matching = Array.from(sources).filter(
      (link) =>
        link.textContent?.trim() === 'Equipment' &&
        link.href === location.href &&
        link.checkVisibility() &&
        !link.closest('[hidden], [inert], [onclick], [target], [download], [aria-disabled="true"]'),
    )
    if (matching.length !== 1 || document.querySelector('#inventory-form')) return 'wrong-screen'
  } else {
    const headings = document.querySelectorAll(
      '#inventory-form > .inventory_header > .inventory_middle > span > span.active > a',
    )
    if (
      document.querySelectorAll('div.inventory > form#inventory-form').length !== 1 ||
      headings.length !== 2 ||
      !Array.from(headings).every((element) =>
        /^\[?my\s+owned\s+items\]?$/i.test(element.textContent?.trim() ?? ''),
      )
    )
      return 'wrong-screen'
  }
  if (root.dataset.meridianReview !== '1' || !root.dataset.meridianBuild) return 'no-loader'
  if (inspectOnly) {
    if (root.dataset.meridianBuild !== revision) return 'stale'
    if (equipment) {
      const bridges = document.querySelectorAll(
        '[data-meridian-shell] > :is(.swc_header, .swc-content-rightmenu) > meridian-bridge',
      )
      const bar = bridges[0]?.shadowRoot?.querySelector('.game-bar')
      const active = document.querySelectorAll<HTMLAnchorElement>(
        '[data-meridian-shell] > .swc-content-rightmenu .menu a[data-meridian-current]',
      )
      if (
        bridges.length !== 1 ||
        !bar ||
        active.length !== 1 ||
        active[0]?.href !== location.href ||
        active[0].textContent?.trim() !== 'Equipment' ||
        document.querySelector('[data-meridian-item-list], meridian-item-detail')
      )
        return 'inactive'
      const controls = Array.from(bar.querySelectorAll('a, button'))
      if (
        controls.some(
          (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
        )
      )
        return 'clipped'
      return root.scrollWidth > root.clientWidth + 1 ? 'overlap' : 'equipment'
    }
    const table = document.querySelector<HTMLTableElement>(
      '#inventory-form > table[data-meridian-item-list]',
    )
    const head = table?.rows[0]
    const actions = document.querySelector('#inventory-form > .inventory_action_pane')
    if (
      !table ||
      !head ||
      !actions ||
      head.cells.length !== 7 ||
      document.querySelectorAll('meridian-deck').length !== 1
    )
      return 'inactive'
    // With checked items the action pane covers the end of the list on purpose.
    const docked = actions.hasAttribute('data-meridian-docked')
    if (
      root.scrollWidth > root.clientWidth + 1 ||
      (docked
        ? actions.getBoundingClientRect().top < 0
        : actions.getBoundingClientRect().top + 1 < table.getBoundingClientRect().bottom)
    )
      return 'overlap'
    const columns = Array.from(head.cells, (cell) => cell.getBoundingClientRect().left)
    const rows = table.querySelectorAll<HTMLTableRowElement>('tr.inventory_entity_row')
    for (const row of rows) {
      if (!row.getClientRects().length) continue
      if (
        row.cells.length !== columns.length ||
        row.querySelectorAll('.inventory_image button[data-meridian-owned]').length !== 1
      )
        return 'inactive'
      for (const cell of row.cells) {
        if (cell.scrollWidth > cell.clientWidth + 1 || cell.scrollHeight > cell.clientHeight + 1)
          return 'clipped'
        const x = columns[cell.cellIndex]
        if (
          x !== undefined &&
          getComputedStyle(row).display === 'table-row' &&
          Math.abs(cell.getBoundingClientRect().left - x) > 2
        )
          return 'alignment'
      }
    }
    return 'verified'
  }
  if (root.dataset.meridianBuild === revision) return 'current'
  if (
    document
      .querySelector('meridian-bridge')
      ?.shadowRoot?.querySelector('.navigate[aria-expanded="true"]') ||
    document.querySelector(
      'dialog[open], [aria-modal="true"]:not([hidden]), [data-meridian-browsing]',
    ) ||
    document.activeElement?.closest(
      'meridian-bridge, meridian-deck, meridian-item-detail, [data-meridian-owned]',
    )
  )
    return 'busy'

  return new Promise<string>((resolve) => {
    const timeout = window.setTimeout(failed, 6000)
    function end(result: string) {
      window.clearTimeout(timeout)
      root.removeEventListener('meridian:reviewed', mounted)
      root.removeEventListener('meridian:review-failed', failed)
      resolve(result)
    }
    function mounted() {
      end(root.dataset.meridianBuild === revision ? 'updated' : 'different')
    }
    function failed() {
      end('failed')
    }
    root.addEventListener('meridian:reviewed', mounted)
    root.addEventListener('meridian:review-failed', failed)
    root.dispatchEvent(new Event('meridian:update'))
  })
}
