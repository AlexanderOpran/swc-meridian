import { expect, type BrowserContext, type ElementHandle, type Page } from '@playwright/test'
import { exposed, finishedPages, serve } from './arrival'
import { test } from './fixture'

// Used only in the extension's service worker.
declare const chrome: Pick<typeof import('wxt/browser').browser, 'runtime' | 'storage'>

let pages: ReadonlyMap<string, string>
test.beforeAll(async ({ baseURL }) => {
  pages = await finishedPages(baseURL, ['Party', 'Messages', 'Ships', 'Cockpit'])
})

const open = (page: Page, view: string) => page.goto('/native-screens.html?view=' + view)
const station = (page: Page, name: string) =>
  page.locator('meridian-stations').getByRole('link', { name })

test('the page of the game is never seen before the screen of Meridian', async ({ page }) => {
  await serve(page, pages)
  await open(page, 'Party')
  await expect(page.locator('meridian-screen')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  expect(await exposed(page)).toBe(0)
})

test('a page without a screen appears as it is and keeps its focus', async ({ page }) => {
  await serve(page, pages)
  await open(page, 'Other')
  await expect(page.getByRole('heading', { name: 'Another page' })).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  await expect(page.locator('body')).toHaveCSS('opacity', '1')
  await expect(page.locator('input')).toBeFocused()
})

async function switchOff(popup: Page) {
  const power = popup.getByRole('switch').first()
  await power.click()
  await expect(power).not.toBeChecked()
  await popup.close()
}

test('nothing is covered while Meridian is off', async ({ page, extension }) => {
  await switchOff(await extension.open('popup'))
  await serve(page, pages)
  await open(page, 'Party')
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  await expect(page.locator('body')).toHaveCSS('opacity', '1')
  await expect(page.locator('meridian-bridge')).toHaveCount(0)
})

test('the first page after a start of the browser is not left covered', async ({
  context,
  page,
  extension,
}) => {
  await switchOff(await extension.open('popup'))
  await serve(page, pages)
  // The copy of the settings is missing then. The page asks for them, and the copy is written
  // before the answer arrives. Here every switch in it is off.
  await context.serviceWorkers()[0]?.evaluate(async () => {
    const { view } = await chrome.storage.session.get('view')
    await chrome.storage.session.remove('view')
    chrome.runtime.onMessage.addListener(() => {
      const off = Object.assign({}, view, { redesign: false, tools: false })
      chrome.storage.session.set({ view: off }).catch(console.error)
    })
  })
  await open(page, 'Party')
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  await expect(page.locator('body')).toHaveCSS('opacity', '1')
})

// The fixture fails a test for every error that nothing has caught.
test('a page that outlives its extension goes back to the game without an error', async ({
  context,
  page,
}) => {
  await serve(page, pages)
  await open(page, 'Party')
  await expect(page.locator('meridian-screen')).toBeVisible()
  const [worker] = context.serviceWorkers()
  if (!worker) throw new Error('Missing service worker')
  const closed = worker.waitForEvent('close')
  await worker.evaluate(() => setTimeout(() => chrome.runtime.reload()))
  await closed
  await page.evaluate(() => {
    history.pushState(null, '', location.search + '&more=1')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.locator('meridian-bridge')).toHaveCount(0)
  await expect(page.locator('.swc-content-left')).toBeVisible()
  await expect(page.locator('body')).toHaveCSS('opacity', '1')
})

test('a press answers at once, and the wait ends when the player stops it', async ({ page }) => {
  await serve(page, pages)
  await open(page, 'Party')
  const next = station(page, 'Character')
  await expect(next).toBeVisible()
  // Playwright waits for a navigation before it looks at the page, so the page takes the notes.
  const link = await next.elementHandle()
  await page.evaluate((target) => {
    const root = document.documentElement
    const notes: string[] = []
    Object.assign(window, { notes })
    const note = () => {
      const going = target?.hasAttribute('data-meridian-going')
      notes.push(
        `${going ? 'pressed' : 'free'}, ${'meridianLeaving' in root.dataset ? 'waiting' : 'still'}`,
      )
    }
    new MutationObserver(note).observe(root, { attributes: true })
    target?.addEventListener('click', () => setTimeout(() => window.stop(), 300))
  }, link)
  await page.route('**/native-screens.html*', () => {
    // The server never answers.
  })
  await next.click({ noWaitAfter: true })
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { notes: string[] }).notes))
    .toEqual(['pressed, waiting', 'free, still'])
  await expect(page.locator('meridian-screen')).toBeVisible()
})

const stage = (page: Page) => page.locator('meridian-stage')

interface Kept {
  readonly left: number
  readonly marks: readonly (readonly number[])[]
}

/** The shapes in the session storage of the extension, once there are as many as expected. */
async function shapes(context: BrowserContext, count: number): Promise<[string, Kept][]> {
  const read = async () => {
    const all = await context.serviceWorkers()[0]?.evaluate(() => chrome.storage.session.get(null))
    return Object.entries(all ?? {}).filter(([key]) => key.startsWith('shape:'))
  }
  await expect.poll(async () => (await read()).length).toBe(count)
  return (await read()) as [string, Kept][]
}

/** From now on the server never answers. */
const hold = (page: Page) =>
  page.route('**/native-screens.html*', () => {
    // No answer
  })

/**
 * Leaves the page, looks at it while the answer is missing, and stops the wait. Playwright waits for
 * a navigation before it looks at a page, so the page does all of this itself.
 */
async function leave(page: Page, way: ElementHandle | 'action' | 'form' | 'reload') {
  await hold(page)
  return page.evaluate(async (target) => {
    const root = document.documentElement
    const bar = document.querySelector('meridian-bridge')?.shadowRoot
    const spine = document.querySelector('meridian-stations')?.shadowRoot
    const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time))
    const look = () => {
      const layer = document.querySelector('meridian-stage')
      const place = bar?.querySelector('.activity-name, [popovertarget="activities"]')
      return {
        leaving: root.hasAttribute('data-meridian-leaving'),
        name: place?.textContent.trim(),
        station: spine?.querySelector('[data-meridian-going]')?.textContent.trim(),
        layers: document.querySelectorAll('meridian-stage').length,
        panels: bar?.querySelectorAll('dialog[open], :popover-open').length,
        paths: layer?.querySelectorAll('path').length,
        pictures: layer?.querySelectorAll('canvas').length,
        opacity: layer && getComputedStyle(layer).opacity,
        takesPress: layer && getComputedStyle(layer).pointerEvents !== 'none',
        moving: layer?.getAnimations({ subtree: true }).length,
      }
    }
    if (target instanceof HTMLElement) target.click()
    else if (target === 'reload') location.reload()
    else {
      const [form, link] = [document.createElement('form'), document.createElement('a')]
      // The form goes to a page of the menus, but what it does is up to the server.
      form.method = 'post'
      form.action = location.href
      link.href = '?view=Party&act=1'
      document.querySelector('.swc-content-left')?.append(form, link)
      if (target === 'form') form.submit()
      else link.click()
    }
    await wait(30)
    const gliding = spine
      ?.querySelector('[data-meridian-going]')
      ?.getAnimations({ subtree: true })
      .some(({ effect }) => effect instanceof KeyframeEffect && effect.pseudoElement === '::before')
    // The skeleton comes after 180 ms.
    await wait(400)
    const during = look()
    window.stop()
    await wait(30)
    return { gliding, during, after: look() }
  }, way)
}

async function press(page: Page, name: string) {
  const link = await station(page, name).elementHandle()
  if (!link) throw new Error('Missing station ' + name)
  return leave(page, link)
}

test('a skeleton has its lines where the words will be', async ({ context, page }) => {
  await serve(page, pages)
  await open(page, 'Party')
  const heading = page.locator('meridian-screen').getByRole('heading', { level: 1 })
  await expect(heading).toHaveText('Party')
  const [[key, shape] = ['', undefined]] = await shapes(context, 1)
  expect(key).toBe('shape:/native-screens.html|view=party')
  const text = await heading.evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const { x, y, width, bottom } = range.getBoundingClientRect()
    return { x, y, width, bottom }
  })
  const lines = shape?.marks.filter(
    ([x = 0, y = 0, width = 0, , , tone]) =>
      tone === 4 &&
      Math.abs(x - text.x) <= 1 &&
      Math.abs(width - text.width) <= 1 &&
      y > text.y &&
      y < text.bottom,
  )
  expect(lines).toHaveLength(1)
})

test('a skeleton has places and sizes but no words', async ({ context, page }) => {
  await serve(page, pages)
  await open(page, 'Messages')
  const [[, shape] = ['', undefined]] = await shapes(context, 1)
  const parts = ['height', 'left', 'marks', 'native', 'top', 'width']
  expect(Object.keys(shape ?? {}).toSorted()).toEqual(parts)
  expect(shape?.marks.length).toBeGreaterThan(20)
  expect(shape?.marks.flat().every((value) => typeof value === 'number')).toBe(true)
})

test('a slow answer shows the skeleton of the next page, and a stop takes it away', async ({
  context,
  page,
}) => {
  await serve(page, pages)
  await open(page, 'Cockpit')
  await shapes(context, 1)
  await open(page, 'Party')
  await shapes(context, 2)
  const { during, after } = await press(page, 'Cockpit')
  expect(during).toMatchObject({
    leaving: true,
    name: 'Cockpit',
    station: 'Cockpit',
    layers: 1,
    opacity: '1',
    takesPress: false,
    // The page of this test asks for reduced motion.
    moving: 0,
  })
  expect(during.paths).toBeGreaterThan(2)
  expect(after).toMatchObject({ leaving: false, name: 'Party', station: undefined, layers: 0 })
})

test('an open panel gives way to the skeleton and can be opened again', async ({ page }) => {
  await serve(page, pages)
  await open(page, 'Party')
  const panel = page.getByRole('dialog', { name: 'Navigate' })
  await page.keyboard.press('Alt+k')
  const link = await panel.getByRole('link', { name: 'Cockpit' }).elementHandle()
  if (!link) throw new Error('Missing link in the panel')
  const { during, after } = await leave(page, link)
  expect(during).toMatchObject({ layers: 1, opacity: '1', panels: 0 })
  expect(after).toMatchObject({ layers: 0, panels: 0 })
  await page.keyboard.press('Alt+k')
  await expect(panel).toBeVisible()
})

test('a page that was never open gets a plain skeleton', async ({ page }) => {
  await serve(page, pages)
  await open(page, 'Party')
  await expect(page.locator('meridian-screen')).toBeVisible()
  const { during } = await press(page, 'Cockpit')
  // One path for the cards and one for the lines
  expect(during).toMatchObject({ name: 'Cockpit', layers: 1, paths: 2 })
})

for (const way of ['action', 'form', 'reload'] as const)
  test(`the page stays in view until the answer: ${way}`, async ({ page }) => {
    await serve(page, pages)
    await open(page, 'Party')
    await expect(page.locator('meridian-screen')).toBeVisible()
    const { during } = await leave(page, way)
    expect(during).toMatchObject({ leaving: true, name: 'Party', layers: 0 })
  })

test('the new page takes over without a trace of the skeleton', async ({ context, page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await serve(page, pages)
  await open(page, 'Cockpit')
  await shapes(context, 1)
  await open(page, 'Party')
  await shapes(context, 2)
  const slow = 400
  await page.route('**/native-screens.html*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, slow))
    await route.fallback()
  })
  await station(page, 'Cockpit').click()
  await expect(page.locator('meridian-screen').getByRole('heading', { level: 1 })).toHaveText(
    'Cockpit',
  )
  await expect(stage(page)).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-turn')
  await expect(page.locator('html')).not.toHaveAttribute('data-meridian-cover')
  expect(await exposed(page)).toBe(0)
})

test('the light of the rail and a shared picture move to their new places', async ({
  context,
  page,
}) => {
  // The game shows the same picture of a ship on both pages.
  const ship = `src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='90' height='90'%3E%3Cpath d='M9 80 45 9l36 71z'/%3E%3C/svg%3E"`
  const shared = new Map(
    Array.from(pages, ([view, html]) => [
      view,
      html.replace(/<img[^>]*Long Tide[^>]*>/g, (tag) => tag.replace(/src="[^"]*"/, ship)),
    ]),
  )
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await serve(page, shared)
  await open(page, 'Cockpit')
  await shapes(context, 1)
  // The address in the menus, so that Ships has the light.
  await page.goto('/native-screens.html?entityType=Ships')
  await shapes(context, 2)
  const { gliding, during, after } = await press(page, 'Cockpit')
  expect(gliding).toBe(true)
  expect(during).toMatchObject({ layers: 1, pictures: 1 })
  expect(after.layers).toBe(0)
  await expect(page.locator('canvas[data-meridian-carried]')).toHaveCount(0)
})

test('going back shows the finished page at the same place', async ({ page }) => {
  await serve(page, pages)
  await open(page, 'Party')
  await expect(page.locator('meridian-screen')).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: 120, behavior: 'instant' }))
  const top = await page.evaluate(() => window.scrollY)
  await open(page, 'Messages')
  await expect(page.locator('meridian-screen')).toBeVisible()
  await page.goBack()
  await expect(page.locator('meridian-screen')).toBeVisible()
  expect(await exposed(page)).toBe(0)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top)
})
