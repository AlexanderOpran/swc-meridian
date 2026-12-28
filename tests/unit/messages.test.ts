import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bindMessages } from '../../src/adapters/messages'
import { lineOf, proseOf } from '../../src/adapters/prose'
import { signOf } from '../../src/features/messages/kinds'
import {
  clock,
  dayName,
  find,
  groupDays,
  headlineOf,
  isNew,
  momentAt,
  momentOf,
  nearDay,
  openingOf,
  phraseIn,
  splitPhrase,
  wordsIn,
  type Block,
  type EventsModel,
  type MailboxModel,
} from '../../src/features/messages/model'

const header = `<div><p id="clockyear">28</p><p id="clockday">32</p>
  <span id="clockhour">12</span>:<span id="clockminute">46</span></div>`
/** Seconds of game time at Year 28 Day 32, 9:40. */
const visit = ((28 * 365 + 31) * 24 + 9) * 3600 + 40 * 60 + 12

function mount(html: string) {
  document.body.innerHTML = `${header}<div id="column"><div id="flashmsgArea"></div>${html}</div>`
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return column
}
function element<T extends Element = HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector)
  if (!found) throw new Error(`No ${selector}`)
  return found
}
function defined<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Nothing there')
  return value
}
const swap = (from: string, to: string) => (html: string) => {
  if (!html.includes(from)) throw new Error(`No ${from}`)
  return html.replace(from, to)
}

const bubble = (id: number, head: string, text: string, controls: string) =>
  `<div class="messagebubble" id="message_${id}">
    <div class="messagedate">Year 28 Day ${head}</div>
    <div class="messagecontentwrap">
      <div class="messageavatar"><img src="data:," class="blockImage" width="100" alt=""></div>
      <div class="messagecontent"><div>${text}</div></div></div>
    <div class="messagecontrols">${controls}</div></div>`
const erase = `<a class="ui-ajax-call" data-ajax-method="ajaxDeleteMessage">Delete</a>`
const poster = `<div style="background: #222"><p><b>PILOTS WANTED</b></p><br>
  <img src="data:,"><p>We carry <strong>grain</strong> and people.<br>
  Read <a href="/faction/9">our page</a> or <a href="https://www.trust.example.org/a?b=1" target="_blank">sign on</a>.</p><hr>
  <ul><li>A berth</li><li>Pay</li></ul><script>steal()</script></div>`

const mailbox = `<div class="messages-panel">
  <div class="messages-left"><img src="data:," usemap="#boxes" alt="">
    <map name="boxes"><area href="?mode=sent" alt="Sent Messages"></map></div>
  <div class="messages-top"><div>Messages: Post Office</div></div>
  <div class="messages-small-menu"><div class="tablecell horizontal-menu">
    <a href="${location.pathname}">Read Messages</a> <a href="?mode=send">Send Messages</a>
    <a href="?mode=sent">Sent Messages</a></div></div>
  <div class="messages-pane"><form method="POST" name="darknessMessage">
    <input type="hidden" name="newMessages" value="">
    ${bubble(71, '32, 9:40: Message from <a href="/profile?of=Ada">Ada Renn</a>', 'It fits.<br><br>Thank you!', `<a href="?mode=dialog&to=Ada">Reply</a> ${erase} <a href="?mode=dialog&to=Ada&hide_dialog=true">View History</a>`)}
    ${bubble(70, '31, 20:04: Message from <a href="?mode=send&to=Corvin">Corvin Ashdale</a>', poster, `<a href="?mode=dialog&to=Corvin">Reply</a> ${erase}`)}
    ${bubble(69, '30, 6:02: Message from Harbormaster Lune (<span class="protected-asset-font">Quest NPC</span>)', '<h4>About piers</h4><table><tbody><tr><td>One.</td></tr><tr><td>Two.</td></tr></tbody></table>', erase)}
    <div class="messages-archive-note">Showing messages from Year 28 Day 32 till Year 27 Day 310.
      <a href="?start=1&end=2"> Show More.</a></div>
  </form></div></div>`

function letters(change: (html: string) => string = (html) => html): MailboxModel {
  const model = bindMessages(mount(change(mailbox)))?.read()
  if (!model) throw new Error('No mailbox')
  return model as MailboxModel
}

const occurrence = (id: number, kind: string, date: string, text: string) =>
  `<div class="eventmsg" data-eventid="${id}">
    <div class="eventicon"><img src="data:," title="${kind}"></div><div class="eventindex">1</div>
    <div class="eventdate desktop_only">Year 28 ${date}</div>
    <div class="eventdateshort mobile_only">Y28</div>
    <div class="eventtext">${text}</div><div class="eventpriv"></div></div>`
const option = (query: string, name: string, more = '') =>
  `<option value="/events?${query}&lastRead=${visit}"${more}>${name}</option>`
const log = `<div class="tablecell horizontal-menu">
    <a href="?mode=perso">0 Personal Events</a> <a href="?mode=factions">1,204 Faction Events</a>
    <a href="?mode=room">3 Room Events</a></div>
  <div class="tableborder tableheader"><span class="clickable"><img id="export" src="data:," alt="Export"></span>
    <div>Showing Personal Events (1 - 50)</div>
    <span><select class="ui-url-jumplist">${option('dateRange=1', 'Last Day')}${option('dateRange=2', 'Last Week', ' selected')}</select>
      <select class="ui-url-jumplist">${option('intEventType=0', '-- No Filter --', ' selected')}${option('intEventType=3', 'XP')}${option('intEventType=9', 'NPC')}</select></span></div>
  <div id="events_panel" class="tablecell events_panel">
    <div class="eventheader"><div class="eventdate">Date</div><div class="eventtext">Event</div></div>
    ${occurrence(9, 'XP', 'Day 32, 11:20', 'You gained 5 XP with the following message: Finished a round trip above <a href="/city/4">Aster Vale</a> at (3, 11)')}
    ${occurrence(8, 'NPC', 'Day 32, 9:40', 'The contract of <strong>Oren Pike</strong> has ended.')}
    ${occurrence(7, 'XP', 'Day 31, 23:05', 'You gained 1,250 XP with the following message: You docked.')}
  </div>
  <form method="post" id="paging"><table><tbody><tr><td>See Events
    <input type="text" name="min" value="1"> - <input type="text" name="max" value="50">
    <input type="submit" value="Go!"></td>
    <td><span class="event_links"><strong><a href="?min=51&max=100">[Next Page]</a></strong></span></td></tr></tbody></table></form>
  <form method="post" class="js-download-dialog"><input type="hidden" name="min" value="1">
    <div style="display: none"><input type="submit" value="Export"></div></form>`

function events(change: (html: string) => string = (html) => html): EventsModel {
  const model = bindMessages(mount(change(log)))?.read()
  if (!model) throw new Error('No events')
  return model as EventsModel
}

function prose(html: string) {
  const root = document.createElement('div')
  root.innerHTML = html
  return proseOf(root)
}
const plain = (blocks: readonly Block[]) =>
  blocks.map((block) => (block.kind === 'rule' ? '---' : block.lines.map(wordsIn).join(' | ')))

describe('the mailbox', () => {
  it('reads who wrote, when and what', () => {
    const model = letters()
    expect(model).toMatchObject({
      kind: 'letters',
      now: momentAt(28, 32, 12, 46),
      notes: [],
      span: 'Showing messages from Year 28 Day 32 till Year 27 Day 310.',
    })
    expect(model.older?.label).toBe('Show More')
    expect(model.nav?.map(({ label, links }) => [label, links[0]?.current])).toEqual([
      ['Read Messages', true],
      ['Send Messages', false],
      ['Sent Messages', false],
    ])
    const [first, second, third] = model.letters
    expect(first).toMatchObject({
      who: 'Ada Renn',
      says: 'Message from',
      time: 'Year 28 Day 32, 9:40',
      at: momentAt(28, 32, 9, 40),
      role: '',
      opening: 'It fits. Thank you!',
      decorated: false,
    })
    expect(first?.profile).toMatch(/\/profile\?of=Ada$/u)
    expect(first?.ways.map(({ label }) => label)).toEqual(['View History'])
    expect(second).toMatchObject({ who: 'Corvin Ashdale', decorated: true, pictures: 1, ways: [] })
    // A character of the game can not be answered.
    expect(third).toMatchObject({ who: 'Harbormaster Lune', role: 'Quest NPC', profile: '' })
    expect(third).toMatchObject({ reply: null, remove: { label: 'Delete', enabled: true } })
  })

  it('shows none of the ids that the page carries', () => {
    const { letters: all } = letters()
    expect(all.map(({ key }) => key).some((key) => key > 60)).toBe(false)
    expect(JSON.stringify(all)).not.toContain('message_')
  })

  it('deletes with one press on the original key and keeps the keys of the others', () => {
    const binding = defined(bindMessages(mount(mailbox)))
    const before = binding.read() as MailboxModel
    const press = vi.fn<() => void>()
    element('#message_71 .ui-ajax-call').addEventListener('click', press)
    before.letters[0]?.remove?.press()
    expect(press).toHaveBeenCalledOnce()
    element('#message_71').remove()
    const after = binding.read() as MailboxModel
    expect(after.letters.map(({ key }) => key)).toEqual(
      before.letters.slice(1).map(({ key }) => key),
    )
  })

  it.each([
    ['a bubble without a sender', swap('Message from <a href="/profile?of=Ada">Ada Renn</a>', '')],
    ['a bubble without its words', swap('class="messagecontent"', 'class="other"')],
    [
      'a control that it does not know',
      swap(
        '<div class="messages-archive-note">',
        '<button>Mark</button><div class="messages-archive-note">',
      ),
    ],
    ['no list of messages', swap('<form method="POST"', '<div')],
    [
      'a field for an answer',
      swap(
        '<form method="POST" name="darknessMessage">',
        '<form method="POST" name="darknessMessage"><textarea name="text"></textarea>',
      ),
    ],
  ])('leaves a page with %s as it is', (_, change) => {
    expect(bindMessages(mount(change(mailbox)))?.read() ?? null).toBeNull()
  })

  it('shows words that belong to no letter, and a time that it can not read', () => {
    const model = letters((html) =>
      swap(
        'Day 32, 9:40',
        'Day 32, 29:40',
      )(
        swap(
          '<div class="messages-archive-note">',
          '<p>Your box is full.</p><div class="messages-archive-note">',
        )(html),
      ),
    )
    expect(model.notes).toEqual(['Your box is full.'])
    expect(model.letters[0]).toMatchObject({ at: null, time: 'Year 28 Day 32, 29:40' })
  })

  it('finds letters by the words in them', () => {
    const { letters: all } = letters()
    expect(find(all, ' GRAIN  corvin ').map(({ who }) => who)).toEqual(['Corvin Ashdale'])
    expect(find(all, 'steal')).toEqual([])
    expect(find(all, ' ')).toBe(all)
  })
})

describe('the words of a letter', () => {
  it('keeps paragraphs, headings, lists and lines', () => {
    const { blocks, pictures, decorated } = prose(poster)
    expect(plain(blocks)).toEqual([
      'PILOTS WANTED',
      'We carry grain and people. | Read our page or sign on.',
      '---',
      'A berth',
      'Pay',
    ])
    expect(blocks.map(({ kind }) => kind)).toEqual(['heading', 'text', 'rule', 'item', 'item'])
    expect([pictures, decorated]).toEqual([1, true])
  })

  it('takes one break as a new line and two as a new paragraph', () => {
    expect(plain(prose('\n One<br> two <br><br><br>\n Three\n').blocks)).toEqual([
      'One | two',
      'Three',
    ])
    expect(prose('<img src="data:,"><br>')).toMatchObject({ blocks: [], pictures: 1 })
  })

  it('takes nothing but words and web addresses from another player', () => {
    const { blocks } = prose(`<b onclick="x()">Bold</b> &lt;img src=x onerror=alert(1)&gt;
      <a href="javascript:alert(1)">one</a> <a href="data:text/html,x">two</a>
      <a href="/a" onclick="x()">three</a> <a href="https://me:pw@example.org">four</a>
      <a href="https://www.example.org/x">five</a><style>p{}</style><span hidden>six</span>
      <span style="display: none">seven</span><button>eight</button>`)
    const [block] = blocks
    const spans = block?.kind === 'text' ? block.lines.flat() : []
    expect(spans.map(({ text }) => text).join('')).toBe(
      'Bold <img src=x onerror=alert(1)> one two three four five',
    )
    expect(spans.filter(({ link }) => link).map(({ link }) => link)).toEqual([
      { href: 'https://www.example.org/x', target: '', away: 'example.org' },
    ])
  })

  it('names the site only for a link that leaves the game', () => {
    const [, text] = prose(poster).blocks
    const links = text?.kind === 'text' ? text.lines.flat().flatMap(({ link }) => link ?? []) : []
    expect(links.map(({ away, target }) => [away, target])).toEqual([
      ['', ''],
      ['trust.example.org', '_blank'],
    ])
  })

  it('shortens a long opening and leaves a short one alone', () => {
    const text = (words: string): Block => ({
      kind: 'text',
      lines: [[{ text: words, strong: false, link: null }]],
    })
    expect(openingOf([text('Short.'), { kind: 'rule' }, text('Next.')])).toBe('Short. Next.')
    expect(openingOf([text('word '.repeat(60))], 20)).toBe('word word word word…')
  })
})

describe('the events', () => {
  it('reads the lists, the period, the filter and every event', () => {
    const model = events()
    expect(model.tabs.map(({ name, count, current }) => [name, count, current])).toEqual([
      ['Personal', 0, true],
      ['Faction', 1204, false],
      ['Room', 3, false],
    ])
    expect(model.choices.map(({ name, options, chosen }) => [name, options, chosen])).toEqual([
      ['Period', ['Last Day', 'Last Week'], 1],
      ['Filter', ['No Filter', 'XP', 'NPC'], 0],
    ])
    expect(model).toMatchObject({
      range: { from: 1, to: 50 },
      seen: momentAt(28, 32, 9, 40),
      seek: { from: '1', to: '50', go: { label: 'Go' } },
    })
    expect(model.pages.map(({ label }) => label)).toEqual(['Next Page'])
    expect(
      model.events.map(({ time, kind, phrase, words }) => [time, kind, phrase, wordsIn(words)]),
    ).toEqual([
      [
        '11:20',
        'XP',
        'You gained 5 XP with the following message:',
        'Finished a round trip above Aster Vale at (3, 11)',
      ],
      ['9:40', 'NPC', '', 'The contract of Oren Pike has ended.'],
      ['23:05', 'XP', 'You gained 1,250 XP with the following message:', 'You docked.'],
    ])
    expect(model.events[0]?.words[1]?.link?.href).toMatch(/\/city\/4$/u)
  })

  it('hides every part of the original page that the screen replaces', () => {
    const { root, also } = defined(bindMessages(mount(log)))
    expect(root.id).toBe('events_panel')
    expect(also).toHaveLength(4)
    expect(document.querySelectorAll('#column > *')).toHaveLength(6)
  })

  it('changes a select of the page once, and asks for a stretch with one press', () => {
    const model = events()
    const change = vi.fn<(event: Event) => void>()
    const filter = element<HTMLSelectElement>('select:nth-of-type(2)')
    filter.addEventListener('change', change)
    model.choices[1]?.pick(2)
    expect(change).toHaveBeenCalledOnce()
    expect(filter.value).toContain('intEventType=9')
    const submit = vi.fn<(event: Event) => void>((event) => event.preventDefault())
    element('#paging').addEventListener('submit', submit)
    model.seek?.setFrom('20')
    expect(submit).not.toHaveBeenCalled()
    model.seek?.go.press()
    expect(submit).toHaveBeenCalledOnce()
    expect(element<HTMLInputElement>('#paging [name="min"]').value).toBe('20')
  })

  it.each([
    [
      'a row without its words',
      swap('class="eventtext">The contract', 'class="other">The contract'),
    ],
    ['a tab without a count', swap('3 Room Events', 'Room Events')],
    ['no heading', swap('Showing Personal Events (1 - 50)', '')],
    [
      'a control that it does not know',
      swap('<div class="eventheader">', '<button>Mark all</button><div class="eventheader">'),
    ],
    ['no selects', swap('<select class="ui-url-jumplist">', '<select>')],
  ])('leaves a page with %s as it is', (name, change) => {
    const twice = name === 'no selects' ? change(change(log)) : change(log)
    expect(bindMessages(mount(twice))?.read() ?? null).toBeNull()
  })

  it('counts what is new only as far as the page can know it', () => {
    const model = events()
    expect(model.events.map((event) => isNew(event, model.seen))).toEqual([true, false, false])
    const since = 'since Day 32, 9:40'
    const old = model.events.slice(1)
    expect(headlineOf(model)).toEqual({ lead: '1 new', rest: since })
    expect(headlineOf({ ...model, events: old })).toEqual({ lead: 'Nothing new', rest: since })
    expect(headlineOf({ ...model, events: model.events.slice(0, 1) }).lead).toBe(
      'All 1 on this page are new',
    )
    // A later page, a filtered list and a page without a last visit can't tell.
    const range = { from: 51, to: 100 }
    const choices = model.choices.map((choice) => Object.assign({}, choice, { chosen: 1 }))
    for (const part of [{ range }, { choices }, { seen: null }, { events: [] }])
      expect(headlineOf({ ...model, events: old, ...part }).lead).toBe('')
  })
})

describe('the combat events', () => {
  // This page doesn't name its list, and two pictures lead to the events and to the reports.
  const fight = (html: string) =>
    html
      .replace('?mode=room', '?mode=combat')
      .replace('3 Room Events', '0 Combat Events')
      .replace('Showing Personal Events', 'Showing Events')
      .replace(
        '<span class="clickable">',
        `<span class="clickable"><a href="/members/events/index.php?mode=combat&dateRange=2"><img title="Events"></a>
          <a href="/members/events/reports.php?mode=combat&dateRange=2"><img title="Reports"></a>`,
      )
      .replace(
        '<div class="eventpriv">',
        `<div class="eventlocation"><a href="/rules/?planet=1">Bellshore</a>, <a href="/rules/?system=2">Farwater</a></div>
          <div class="eventpriv">`,
      )
  beforeEach(() => {
    history.replaceState(null, '', '/members/events/index.php?mode=combat&dateRange=1')
  })
  afterEach(() => {
    history.replaceState(null, '', '/')
  })

  it('finds the open list by its address', () => {
    expect(events(fight).tabs.map(({ name, current }) => [name, current])).toEqual([
      ['Personal', false],
      ['Faction', false],
      ['Combat', true],
    ])
  })

  it('leads to the reports', () => {
    expect(events(fight).forms).toMatchObject([
      { label: 'Events', current: true },
      { label: 'Reports', current: false },
    ])
    expect(events().forms).toEqual([])
  })

  it('keeps the links of the place', () => {
    const [battle] = events(fight).events
    expect(battle?.place.map(({ text }) => text).join('')).toBe('Bellshore, Farwater')
    expect(battle?.place.filter(({ link }) => link)).toHaveLength(2)
  })
})

describe('the words and times of the game', () => {
  it('reads a moment and says it back', () => {
    const at = momentOf('Year 28 Day 32, 9:07')
    expect(at).toBe(momentAt(28, 32, 9, 7))
    expect(clock(at ?? 0)).toBe('9:07')
    expect(dayName(at ?? 0, momentAt(28, 40))).toBe('Day 32')
    expect(dayName(at ?? 0, momentAt(29, 1))).toBe('Year 28, Day 32')
    for (const wrong of [
      '',
      'Day 3, 9:07',
      'Year 28 Day 0, 9:07',
      'Year 28 Day 366, 9:07',
      'Year 28 Day 3, 24:00',
    ])
      expect(momentOf(wrong)).toBeNull()
  })

  it('knows today and yesterday across a new year', () => {
    const now = momentAt(28, 1, 0, 5)
    expect(nearDay(momentAt(28, 1) ?? 0, now)).toBe('today')
    expect(nearDay(momentAt(27, 365, 23, 59) ?? 0, now)).toBe('yesterday')
    expect(nearDay(momentAt(27, 364) ?? 0, now)).toBe('')
    expect(nearDay(0, null)).toBe('')
  })

  it('takes the repeated phrase apart without losing a word', () => {
    const line = lineOf(
      Object.assign(document.createElement('p'), {
        innerHTML: 'You gained 5 XP with the following message: <b>Done</b> here.',
      }),
    )
    const { phrase, words } = splitPhrase(line)
    expect(`${phrase} ${wordsIn(words)}`).toBe(wordsIn(line))
    const parts = phraseIn(phrase)
    expect(parts).toEqual(['You gained ', '5 XP', '', ' with the following message:'])
    expect(parts.join('')).toBe(phrase)
    expect(phraseIn('No number here')).toEqual(['No number here', '', '', ''])
    expect(phraseIn('You gained 1,250 XP today').join('|')).toBe('You gained |1,250 XP| today|')
    // Without a text after it, the phrase stays in the text.
    const alone = [
      { text: 'You gained 5 XP with the following message:', strong: false, link: null },
    ]
    expect(splitPhrase(alone)).toEqual({ phrase: '', words: alone })
  })

  it('has a sign for the categories of the game', () => {
    const kinds = ['XP', 'Credit', 'NPC Transport', 'Travel', 'Combat', 'Inventory Request']
    for (const kind of [...kinds, 'Facility Power', 'Faction Panel', 'General'])
      expect(signOf(kind), kind).not.toBe('')
    expect(signOf('Weather')).toBe('')
  })

  it('groups by day in the order of the page', () => {
    const at = (day: number) => ({ at: momentAt(28, day) })
    const groups = groupDays([at(3), at(3), { at: null }, at(3), at(2)])
    expect(groups.map(({ entries }) => entries.length)).toEqual([2, 1, 1, 1])
    expect(new Set(groups.map(({ id }) => id)).size).toBe(4)
  })
})
