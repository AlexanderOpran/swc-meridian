/**
 * Highlight words in the game's own text with the CSS Custom Highlight API. It changes no nodes, so
 * listeners and open editors keep working.
 */
export function createHighlights(name: string) {
  if (typeof Highlight === 'undefined' || typeof CSS === 'undefined' || !CSS.highlights) return null
  const marks = new Highlight()
  CSS.highlights.set(name, marks)

  function markText(node: Text, terms: readonly string[]) {
    const text = node.data.toLowerCase()
    // Lower case can change the length of a text (“İ”). Offsets would be wrong then, so skip it.
    if (text.length !== node.data.length) return
    for (const term of terms) {
      for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + term.length)) {
        marks.add(
          new StaticRange({
            startContainer: node,
            startOffset: at,
            endContainer: node,
            endOffset: at + term.length,
          }),
        )
      }
    }
  }

  return {
    show(roots: Iterable<Element>, terms: readonly string[]) {
      marks.clear()
      if (!terms.length) return
      for (const root of roots) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
          const node = walker.currentNode
          const own = node.parentElement?.closest('[data-meridian-owned]')
          if (node instanceof Text && (!own || own.matches('[data-meridian-face]')))
            markText(node, terms)
        }
      }
    },
    dispose() {
      CSS.highlights.delete(name)
    },
  }
}
