import { describe, expect, it } from 'vitest'
import { mastheadControls, readMasthead } from '../../src/adapters/game-strip'

function masthead(content = '') {
  const scenery = document.createElement('div')
  scenery.className = 'header_header'
  scenery.innerHTML = `<div id="swcads">${content}</div>
    <div id="headerleft"></div><div id="headerright"></div>`
  return scenery
}

describe('the masthead gives its height to the page', () => {
  it('while it is only a picture, with or without its banner', () => {
    expect(readMasthead(masthead())).toEqual({ banner: null })
    const scenery = masthead('<a href="/community/"><img alt=""></a>')
    expect(readMasthead(scenery)?.banner).toBe(scenery.querySelector('#swcads'))
  })

  it.each(mastheadControls)('but not once it carries %s, and again when that is gone', (name) => {
    const scenery = masthead()
    scenery.setAttribute(name, '')
    expect(readMasthead(scenery)).toBeNull()
    scenery.removeAttribute(name)
    expect(readMasthead(scenery)).toEqual({ banner: null })
  })

  it('nor with words or a part that nobody knows', () => {
    expect(readMasthead(masthead('Maintenance at noon'))).toBeNull()
    const scenery = masthead()
    scenery.append(document.createElement('button'))
    expect(readMasthead(scenery)).toBeNull()
  })
})
