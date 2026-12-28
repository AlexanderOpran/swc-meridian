const destinations = ['overview', 'inventory', 'travel', 'messages'] as const
type Destination = (typeof destinations)[number]
export interface Navigation {
  nav: HTMLElement
  links: { element: HTMLAnchorElement; destination: Destination }[]
}

/** Native anchors own navigation. Never turn page-supplied URLs into extension routes. */
export function safeDestination(link: HTMLAnchorElement): boolean {
  try {
    const page = link.ownerDocument.location
    const url = new URL(link.href, page.href)
    return (
      url.origin === page.origin &&
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username &&
      !url.password &&
      !link.hasAttribute('download')
    )
  } catch {
    return false
  }
}

/**
 * A link that only leads to its page. One that asks first or opens a window of its own keeps that
 * on the original.
 */
export function plainLink(link: HTMLAnchorElement): boolean {
  return (
    link.hasAttribute('href') &&
    safeDestination(link) &&
    !link.onclick &&
    !link.matches('[onclick], [target], [ping]')
  )
}

export function detectNavigation(document: Document): Navigation | null {
  const candidates = document.querySelectorAll<HTMLElement>('nav[aria-label="Game" i]')
  const nav = candidates[0]
  if (!nav || candidates.length !== 1) return null
  const links: Navigation['links'] = []
  for (const element of nav.querySelectorAll<HTMLAnchorElement>(':scope > a[href]')) {
    const label = element.textContent?.trim().toLowerCase()
    const destination = destinations.find((item) => item === label)
    if (
      !destination ||
      !safeDestination(element) ||
      links.some((link) => link.destination === destination)
    )
      return null
    links.push({ element, destination })
  }
  if (
    links.length < 2 ||
    links.filter(({ element }) => element.getAttribute('aria-current') === 'page').length !== 1
  )
    return null
  return { nav, links }
}
