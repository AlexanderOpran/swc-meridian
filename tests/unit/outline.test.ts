import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { outlineScreen } from '../../scripts/outline-browser'
import { words } from '../../scripts/outline-words'
import { parseOutline } from '../../scripts/outline'

// Tests must never reach a real CLI session.
vi.mock('node:child_process', () => ({ spawnSync: vi.fn<() => never>() }))

const origin = 'https://www.swcombine.com'

function read(html: string, path = '/members/position/?action=Equipment') {
  vi.stubGlobal('location', new URL(path, origin))
  document.body.innerHTML = `<main class="swc-content-left">${html}</main>`
  const result = outlineScreen(words, origin)
  return 'lines' in result ? result.lines.join('\n') : result.stopped
}

beforeEach(() => document.body.replaceChildren())
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

describe('the shape of a page', () => {
  it('keeps structure and the words of the game', () => {
    expect(
      read(`<table class="fleet"><tr><th>Ship</th><th>Pilot</th></tr>
        <tr class="row"><td>Vessilar</td><td>Zorblatt Quimby</td></tr></table>
        <form action="/members/position/?action=Drop&id=8841"><input type="submit" value="Drop item"></form>`),
    ).toBe(`page /members/position/?action=Equipment
root .swc-content-left, 0 frames
main.swc-content-left
  table.fleet
    tbody
      tr
        th "Ship"
        th "Pilot"
      tr.row
        td "Aa"
        td "Aa Aa"
  form [action=/members/position/?action=Drop&id=0]
    input [type=submit value="Drop item"]`)
  })

  it('lets nothing private through, wherever it stands', () => {
    const secret = 'Zorblatt'
    const number = '7741963'
    const text = read(
      `<!-- ${secret} -->
      <script>const who = '${secret}'</script>
      <p title="${secret} ${number}" data-owner="${secret}" data-${secret.toLowerCase()}${number}="1">${secret} has ${number} credits, ${secret}'s</p>
      <a href="/community/members/${secret}/?uid=${number}&handle=${secret}#${secret}">x</a>
      <a href="https://example.com/${secret}">x</a>
      <a href="javascript:show('${secret}', ${number})">x</a>
      <a onclick="open_page('${secret}', ${number}); return false">x</a>
      <img src="/img/${secret}_${number}.png" alt="${secret}">
      <input type="text" name="amount" value="${secret}"><input type="hidden" name="token" value="${number}${secret}">
      <input type="checkbox" value="${number}"><textarea>${secret}</textarea>
      <select><option value="${number}">${secret}</option></select>
      <div id="msg_${secret}" class="from-${secret.toLowerCase()} mail_row"></div>
      <div style="background: url(/${secret}.png)" class="${secret}${number}x${number}y1z2" id="${secret} ${number}"></div>
      <meridian-screen>${secret}</meridian-screen><b data-meridian-owned>${secret}</b>
      <p>${`${secret} said something to the party and then left the ship again. `.repeat(6)}</p>`,
      `/members/messages/?read=${number}&from=${secret}`,
    )
    expect(text).not.toMatch(/zorblatt/i)
    expect(text).not.toMatch(/7741963|774|1963/)
    expect(text).toContain('page /members/messages/?read=0&from=Aa')
    expect(text).toContain('onclick=open_page')
    expect(text).toContain('div#(withheld).(withheld).mail_row')
    expect(text).toContain('(another site)')
    expect(text).toContain('"(text)"')
    expect(text).not.toContain('meridian-screen')
  })

  it('counts what repeats instead of listing it', () => {
    const rows = Array.from({ length: 40 }, () => '<li class="ship">Vessilar</li>').join('')
    expect(read(`<ul>${rows}</ul>`)).toContain('li.ship "Aa"\n    … 39 the same')
  })

  it('stops at a sign-in form and on another site', () => {
    expect(read('<form><input type="password"></form>')).toBe('sign-in')
    vi.stubGlobal('location', new URL('https://example.com/'))
    expect(outlineScreen(words, origin)).toEqual({ stopped: 'wrong-origin' })
  })

  it('stands on its own when it is sent to the page', () => {
    vi.stubGlobal('location', new URL('/members/', origin))
    document.body.innerHTML = '<p>Ship</p>'
    const code = `(${outlineScreen.toString()})(${JSON.stringify(words)}, '${origin}')`
    const result: unknown = runInNewContext(code, {
      window,
      document,
      location,
      Element,
      Text,
      URL,
    })
    expect(JSON.stringify(result)).toContain('Ship')
  })

  it('accepts only the two answers it knows', () => {
    expect(parseOutline('{"lines":["page /"]}')).toEqual({ lines: ['page /'] })
    expect(parseOutline('{"stopped":"sign-in"}')).toEqual({ stopped: 'sign-in' })
    for (const raw of ['', 'null', '{"lines":[]}', '{"lines":[1]}', '{"stopped":"Zorblatt"}'])
      expect(parseOutline(raw)).toBeNull()
  })
})
