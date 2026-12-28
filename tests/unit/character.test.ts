import { describe, expect, it, vi } from 'vitest'
import { bindCharacter, hintText } from '../../src/adapters/character'
import { best, neighbor, written, type CharacterModel } from '../../src/features/character/model'

const skill = (name: string, level: number | string, hint = '') =>
  `<tr><td data-overlib-caption="${name}" data-overlib-text="${hint}">
    ${name}   </td><td align="center" width="70">
    ${level}   </td></tr>`
const block = (mark: string, title: string, rows: string) =>
  `<div class="column-item skillBlock" data-group="${mark}"><h2 class="fancy">${title}</h2>
    <div class="tablecell"><table class="tiger_stripes"><tbody>${rows}</tbody></table></div></div>`
const text = (title: string, words = '') =>
  `<div class="column-item"><h2 class="fancy">${title}</h2><div class="tablecell">
    <div class="tableheader">${words}</div></div></div>`

/** The structure of the real character sheet, with a fictional character. */
function page(change: (html: string) => string = (html) => html) {
  document.body.innerHTML = change(`<div id="column"><div id="flashmsgArea"></div>
    <div class="tablecell horizontal-menu">
      <a href="?strMode=sheet">Character Sheet</a> <a href="?slots">Action Slots</a>
      <a href="?strMode=achievements">Achievements</a> <a href="?strMode=profile">Edit Profile</a>
      <a href="?strMode=avatar">Update Avatar</a></div>
    <div class="two-columns"><div class="column-item">
      <h2 class="fancy"><span><strong>Ilen Marsh</strong></span></h2>
      <table class="character"><tbody><tr>
        <td class="tablecell" rowspan="2"><img class="blockImage" src="data:," alt="Ilen Marsh">
          <span class="hp_status hp_unharmed">Unharmed</span> <br> <em>Female Human</em></td>
        <td class="tablecell"><hp-bar3 hp="37" hp-initial="37" hp-max="39"
            ><coloured-status-bar3 value="37" value-max="39" tooltip-prefix="HP"
            ><div title="HP: 37 / 39">37 / 39</div></coloured-status-bar3></hp-bar3>
          <coloured-status-bar3 value="1400" value-max="7000" title="Next in 5.6k XP" unit="XP"
            tooltip="22,400 / 28,000 XP\n5,600 XP To Level 8"
            ><div>Next in 5.6k XP</div></coloured-status-bar3> Level: 7 <br>
          Skill Points: 3 SP <a href="?strMode=distribute" class="ui-confirmed"
            data-confirm-button="Assign Skill Points" data-confirm-message="No refunds."
            >(<u>Assign</u>)</a> <br> Respec Points: 1 RP <br> Created: Y21 D204 (6Y 193D ago)<br>
          ID: <a href="?profile">#40217</a> <br><br>
          <a href="?strMode=resetCharacterSkills"><u>Reset Skills</u></a><br><br>
          <a href="?strMode=dropCharacter"><u>Drop Character</u></a></td>
        <td class="tablecell" rowspan="2"><div><img src="data:," alt="Harbor Trust Logo"></div>
          <strong>Harbor Trust</strong></td></tr></tbody></table></div>
      ${text('Biography', 'Born at the harbor light.<br><br>Now a <b>surveyor</b>.')}
      ${text('Description', '<img src="data:,"> A <a href="?x">brass sextant</a>. &lt;b&gt;')}
      ${text('Forum Signature')}</div>
    <div class="two-columns">
      ${block('general', 'General', skill('Strength', 2, 'Carry 30kg.Each level adds more.') + skill('Dodge', 0))}
      ${block('science', 'Science', skill('R&amp;D Engines', 5, 'A player&amp;#039;s research.'))}
    </div></div>`)
  const column = document.querySelector<HTMLElement>('#column')
  if (!column) throw new Error('No column')
  return column
}

function read(column: HTMLElement): CharacterModel {
  const model = bindCharacter(column)?.read()
  if (!model) throw new Error('No model')
  return model as CharacterModel
}

const swap = (from: string, to: string) => (html: string) => {
  expect(html).toContain(from)
  return html.replace(from, to)
}

describe('character sheet', () => {
  it('reads who they are, how far they have come and how they are', () => {
    expect(read(page())).toMatchObject({
      title: 'Character',
      name: 'Ilen Marsh',
      kind: 'Female Human',
      figure: 'woman',
      faction: { name: 'Harbor Trust', href: '', lines: [] },
      condition: { text: 'Unharmed', warning: false },
      health: { now: 37, max: 39 },
      level: 7,
      experience: {
        load: { now: 1400, max: 7000 },
        text: '5,600 XP To Level 8',
        total: '22,400 / 28,000 XP',
        next: '8',
      },
      points: { count: 3, assign: { label: 'Assign Skill Points', enabled: true } },
      spare: [{ label: 'Respec Points', value: '1 RP' }],
      papers: [
        { label: 'Created', value: 'Y21 D204 (6Y 193D ago)', href: '' },
        {
          label: 'ID',
          value: '#40217',
          href: new URL('?profile', document.location.href).href,
        },
      ],
      notes: [],
      elsewhere: ['Reset Skills', 'Drop Character'],
    })
  })

  it('knows a man from a woman only by the words of the game', () => {
    const figure = (kind: string) => read(page(swap('Female Human', kind))).figure
    expect(figure('Male Human')).toBe('man')
    expect(figure('Female Human')).toBe('woman')
    for (const other of ['Human', 'Maletian', 'Droid, male voice']) expect(figure(other)).toBeNull()
  })

  it('reads every skill in the groups and the order of the page, with its hint as text', () => {
    const { groups } = read(page())
    expect(groups).toEqual([
      {
        name: 'General',
        skills: [
          { name: 'Strength', level: 2, text: 'Carry 30kg. Each level adds more.' },
          { name: 'Dodge', level: 0, text: '' },
        ],
      },
      {
        name: 'Science',
        skills: [{ name: 'R&D Engines', level: 5, text: "A player's research." }],
      },
    ])
    expect(best(groups)).toBe(5)
  })

  it('keeps what a player wrote as words and says what they leave out', () => {
    const { texts } = read(page())
    expect(texts).toEqual([
      {
        title: 'Biography',
        lines: ['Born at the harbor light.', 'Now a surveyor.'],
        beyond: '',
      },
      { title: 'Description', lines: ['A brass sextant. <b>'], beyond: 'pictures and links' },
      { title: 'Forum Signature', lines: [], beyond: '' },
    ])
    expect(texts.map(written)).toEqual([true, true, false])
  })

  it('never calls a text empty that holds only a picture', () => {
    const { texts } = read(
      page(swap('Born at the harbor light.<br><br>Now a <b>surveyor</b>.', '<img>')),
    )
    expect(texts[0]).toEqual({ title: 'Biography', lines: [], beyond: 'pictures' })
    expect(texts.map(written)[0]).toBe(true)
  })

  it('puts two keys of the row beside what they change and drops the way to this page', () => {
    const model = read(page())
    expect(model.nav?.map(({ label }) => label)).toEqual(['Action Slots', 'Achievements'])
    expect(model.editProfile?.label).toBe('Edit Profile')
    expect(model.editPortrait?.label).toBe('Update Avatar')
    const plain = read(page(swap('<img class="blockImage" src="data:," alt="Ilen Marsh">', '')))
    expect(plain).toMatchObject({ portrait: null, editPortrait: null })
    expect(plain.nav?.map(({ label }) => label)).toContain('Update Avatar')
  })

  it('presses the link of the game once, so that its question comes first', () => {
    const column = page()
    const link = column.querySelector('.ui-confirmed')
    const pressed = vi.fn((event: Event) => event.preventDefault())
    link?.addEventListener('click', pressed)
    const { points } = read(column)
    points?.assign?.press()
    expect(pressed).toHaveBeenCalledOnce()
    link?.remove()
    points?.assign?.press()
    expect(pressed).toHaveBeenCalledOnce()
    expect(read(column).points).toEqual({ count: 3, assign: null })
  })

  it('shows a line it does not know as the game wrote it', () => {
    const model = read(
      page((html) =>
        html
          .replace('hp_unharmed">Unharmed', 'hp_other">Wounded')
          .replace('ID: <a', 'In treatment until Y28 D33.<br>Homeworld: Bellshore<br>ID: <a')
          .replace(
            '</tr></tbody></table></div>\n      <div',
            '</tr><tr><td>Rank: Pilot</td></tr></tbody></table></div><div',
          ),
      ),
    )
    expect(model.condition).toEqual({ text: 'Wounded', warning: true })
    expect(model.notes).toEqual(['In treatment until Y28 D33.'])
    expect(model.papers.map(({ label }) => label)).toEqual(['Created', 'Homeworld', 'ID', 'Rank'])
  })

  it('says nothing about a part that the page leaves out', () => {
    const model = read(
      page((html) =>
        html
          .replace(/<hp-bar3[\s\S]*<\/hp-bar3>/u, '')
          .replace(/<coloured-status-bar3 value="1400"[\s\S]*?<\/coloured-status-bar3>/u, '')
          .replace(/Skill Points: [\s\S]*?<\/a> <br>/u, '')
          .replace('<strong>Harbor Trust</strong>', ''),
      ),
    )
    expect(model).toMatchObject({ health: null, experience: null, points: null, faction: null })
  })

  it('reads the health before its bar has drawn itself', () => {
    const model = read(
      page((html) =>
        html
          .replace(/(<hp-bar3[^>]*>)[\s\S]*?(<\/hp-bar3>)/u, '$1$2')
          .replace('hp="37"', 'hp="-4"'),
      ),
    )
    expect(model.health).toEqual({ now: -4, max: 39 })
    expect(model.experience?.next).toBe('8')
  })

  it('stands in for the menu, the head and the skills, and for nothing else', () => {
    const column = page()
    const binding = bindCharacter(column)
    expect(binding?.root).toBe(column.children[2])
    expect(binding?.also).toEqual([column.children[1], column.children[3]])
  })

  it('leaves an unfamiliar page alone', () => {
    expect(bindCharacter(page(swap('class="character"', 'class="other"')))).toBeNull()
    expect(bindCharacter(page((html) => html.replaceAll('skillBlock', 'other')))).toBeNull()
    for (const [from, to] of [
      ['<strong>Ilen Marsh</strong>', ''],
      ['Level: 7', 'Level: seven'],
      ['Level: 7', 'Rank: 7'],
      ['Skill Points: 3 SP', 'Skill Points: some'],
      ['Skill Points: 3 SP', 'Skill Points: 1.5 SP'],
      ['>General<', '><'],
      ['    2   ', '2 (+1)'],
      // The page for assigning points looks the same but has fields among the skills.
      ['    2   ', '2 <input type="number">'],
      ['    2   ', '<select><option>2</select>'],
      ['</td><td align="center" width="70">', '</td><td></td><td align="center" width="70">'],
      ['Respec Points: 1 RP', '<input> Respec Points: 1 RP'],
    ] as const)
      expect(bindCharacter(page(swap(from, to)))?.read(), `${from} → ${to}`).toBeNull()
  })
})

describe('hints of the game', () => {
  it('takes off the second round of escapes and any markup, and nothing more', () => {
    expect(hintText('A player&#039;s &quot;R&amp;D&quot;&nbsp;skill')).toBe(
      'A player\'s "R&D" skill',
    )
    expect(hintText('First.<br />Second&lt;br&gt;third')).toBe('First. Second third')
    expect(hintText('min = 4 km/h, max = 24km/h. 3 < 4 &unknown;')).toBe(
      'min = 4 km/h, max = 24km/h. 3 < 4 &unknown;',
    )
    expect(hintText(null)).toBe('')
  })
})

describe('arrow keys on the sheet', () => {
  // One column of three, one of two, and another row below them.
  const spots = [
    [0, 0],
    [0, 50],
    [0, 100],
    [100, 0],
    [100, 50],
    [0, 200],
  ].map(([x = 0, y = 0]) => ({ x, y, width: 90, height: 40 }))

  it('follows rows and columns as they are drawn', () => {
    expect(neighbor(spots, 0, 'ArrowRight')).toBe(3)
    expect(neighbor(spots, 4, 'ArrowLeft')).toBe(1)
    expect(neighbor(spots, 0, 'ArrowDown')).toBe(1)
    expect(neighbor(spots, 2, 'ArrowDown')).toBe(5)
    expect(neighbor(spots, 5, 'ArrowUp')).toBe(2)
    expect(neighbor(spots, 4, 'ArrowDown')).toBe(2)
    expect(neighbor(spots, 4, 'Home')).toBe(0)
    expect(neighbor(spots, 0, 'End')).toBe(5)
  })

  it('stays put at an edge and ignores other keys', () => {
    expect(neighbor(spots, 2, 'ArrowRight')).toBe(-1)
    expect(neighbor(spots, 0, 'ArrowUp')).toBe(-1)
    expect(neighbor(spots, 0, 'a')).toBe(-1)
    expect(neighbor([], 0, 'ArrowDown')).toBe(-1)
  })
})
