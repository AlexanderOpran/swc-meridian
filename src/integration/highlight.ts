/**
 * Mark words inside the game's own text. A highlight is painted over the text, so
 * no node is split and every listener, editor and copied row stays as it was.
 */
export function createHighlights(name: string) {
  if (typeof Highlight === 'undefined' || typeof CSS === 'undefined' || !CSS.highlights) return null
  const marks = new Highlight()
  CSS.highlights.set(name, marks)

  function markText(node: Text, terms: readonly string[]) {
    const text = node.data.toLowerCase()
    // A few letters change their length in lower case. Their offsets would point elsewhere.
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
