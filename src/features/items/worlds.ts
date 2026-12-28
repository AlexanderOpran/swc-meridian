import type { Glyph } from '../../ui/glyph'
import type { Stop } from './model'

const bodies = {
  ringed: {
    tone: 'teal',
    flare: true,
    base: 'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
    shade: 'M16.2 6.4a7 7 0 0 1-9.4 10.3A9.4 9.4 0 0 0 16.2 6.4z',
    light: 'M12.6 5a7 7 0 0 0-7.5 5.8q1.9.8 3.9.4Q9 7.2 12.6 5z',
    lamp: 'M5.4 9.2Q.4 13.6 1.5 15.7q2 3 10.8-1.2 9.6-4.7 10.3-8 .4-3.3-6.2-1.7 4.5-.7 4 .9-.7 2.5-8.6 6.4-7.6 3.5-8.9 2-.7-1.6 2.1-4.2z',
  },
  moonlit: {
    tone: 'iris',
    flare: true,
    base: 'M18.4 13.2a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    shade: 'M13.4 5.8a8 8 0 0 1-9.6 11.8 8 8 0 1 0 9.6-11.8z',
    light:
      'M10.4 5.2a8 8 0 0 0-7.8 9.6q1.6-6.8 7.8-9.6z M8 10.6a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0',
    lamp: 'M22 4.6a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0',
  },
  banded: {
    tone: 'copper',
    base: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    shade:
      'M17.6 5a9 9 0 0 1-12 13.4q3.6.6 7-1.6H20q.6-1 .8-2.2h-6.4q1.8-2.2 2.4-5h3.8q-.4-1.2-1-2.2h-2.4z',
    light: 'M12 3a9 9 0 0 0-7.8 4.6h7.2Q12 5 13.2 3z M3.2 10h7.6q-.4 1.6-1.4 2.8H3q0-1.5.2-2.8z',
    lamp: 'M11.6 14.2a1.9 1.2 0 1 1-3.8 0 1.9 1.2 0 1 1 3.8 0',
  },
  frozen: {
    tone: 'blue',
    base: 'M20.6 12a8.6 8.6 0 1 1-17.2 0 8.6 8.6 0 1 1 17.2 0',
    shade: 'M17.4 5.3a8.6 8.6 0 0 1-12.2 12Q15 17.4 17.4 5.3z',
    light: 'M12 3.4a8.6 8.6 0 0 0-6.8 3.3l2.6 1.9 2.4-1.4 2 2 2.4-2.6 2.8-.2q-2-3-5.4-3z',
    lamp: 'M7.2 19.2l2.6-2 1.8 1.2 2.6-2 2.4 2.8a8.6 8.6 0 0 1-9.4 0z',
  },
  twin: {
    tone: 'rose',
    flare: true,
    base: 'M15.4 9.4a6.7 6.7 0 1 1-13.4 0 6.7 6.7 0 1 1 13.4 0 M22 17.2a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    shade:
      'M12.8 4.2A6.7 6.7 0 0 1 4 13.5q7.6-.9 8.8-9.3z M20.6 14.2a4 4 0 0 1-5.4 5.8q4.6-1 5.4-5.8z',
    light:
      'M8.7 2.7A6.7 6.7 0 0 0 2.4 11Q3.6 5.6 8.7 2.7z M18 13.2a4 4 0 0 0-3.8 4.8q.6-3.2 3.8-4.8z',
    lamp: 'M20.6 5.6a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0 M8 19.8a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0',
  },
  cratered: {
    tone: 'sand',
    base: 'M20.8 12a8.8 8.8 0 1 1-17.6 0 8.8 8.8 0 1 1 17.6 0',
    shade:
      'M17.6 5.2A8.8 8.8 0 0 1 5.2 17.6q3.4 1 6.8-.6a2 2 0 0 0 3.2-2.2q3.8-4.4 2.4-9.6z M10.6 9.4a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 1 1 4.4 0 M14.6 6.6a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0',
    light:
      'M12 3.2A8.8 8.8 0 0 0 3.2 12l.2 1.6Q4 6.6 12 3.2z M10.6 9.4a2.2 2.2 0 0 1-4 1.3q2.6.6 3.6-2.4z',
    lamp: 'M10.2 13.8a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0',
  },
  belted: {
    tone: 'mint',
    flare: true,
    base: 'M17.6 11a6.2 6.2 0 1 1-12.4 0 6.2 6.2 0 1 1 12.4 0',
    shade: 'M15.2 6.2a6.2 6.2 0 0 1-8.4 8.9q7.4-.8 8.4-8.9z',
    light: 'M11.4 4.8a6.2 6.2 0 0 0-6 7.6q1-5.2 6-7.6z',
    lamp: 'M1.2 14.6l2.2-1 1 1.6-1.6 1.4z M5.6 17.6l2.2-.4.8 2-2 .8z M10.6 19.2l2.4-.6.8 1.8-2.2 1z M16 17.8l2-1.2 1.2 1.6-1.8 1.4z M20 13.6l1.8-1.6 1.2 1.6-1.4 1.8z',
  },
  beacon: {
    tone: 'slate',
    base: 'M12 1.4l2.6 8 8 2.6-8 2.6-2.6 8-2.6-8-8-2.6 8-2.6z',
    shade: 'M12 12l10.6 0-8 2.6-2.6 8z M12 12V1.4l2.6 8z',
    light: 'M12 12V1.4l-2.6 8z M12 12H1.4l8-2.6z',
    lamp: 'M14.2 12a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 1 1 4.4 0',
  },
} satisfies Record<string, Glyph>

/** Gear is as often on somebody or in a craft as on a world. */
const holders = {
  carrier: {
    base: 'M16.7 7.3a4.7 4.7 0 1 1-9.4 0 4.7 4.7 0 1 1 9.4 0 M2.9 21.6q.3-8 9.1-8t9.1 8z',
    shade:
      'M14.5 3.3a4.7 4.7 0 0 1-5.8 7.3q5-1.3 5.8-7.3z M15.6 14q5.2 1.5 5.5 7.6h-7.6q2.7-2.8 2.1-7.6z',
    light:
      'M12 2.6a4.7 4.7 0 0 0-4.6 5.8Q8.5 4.3 12 2.6z M9.4 13.8q-6 1.3-6.5 7.8h2.2q.4-5.4 4.3-7.8z',
    lamp: 'M9.9 16.4h4.2L12 20z',
  },
  craft: {
    base: 'M12 1.6q3.6 4 3.6 9.4l6 5.4v3.2l-6-1.6-1.4 3.4H9.8L8.4 18l-6 1.6v-3.2l6-5.4q0-5.4 3.6-9.4z',
    shade: 'M12 1.6q3.6 4 3.6 9.4l6 5.4v3.2l-6-1.6-1.4 3.4H12q2-9.6 0-19.8z',
    light: 'M12 1.6q-3.6 4-3.6 9.4l-6 5.4v1.2l6.8-4Q9.4 6 12 1.6z',
    lamp: 'M13.5 9.4q0 2.2-1.5 2.2t-1.5-2.2Q10.6 7 12 5.4q1.4 1.6 1.5 4z',
  },
} satisfies Record<string, Omit<Glyph, 'tone'>>

/** The emblems tell places apart on this page. They make no claim about a planet's type. */
export const worlds: readonly Glyph[] = Object.values(bodies)

/** The world behind a place. Every place has one, whatever its own mark is. */
export function backdrop(face: number): Glyph {
  return worlds[face % worlds.length] ?? bodies.ringed
}

/** The mark of a place: a world, or the shape of whoever or whatever holds the gear. */
export function world(face: number): Glyph {
  const behind = backdrop(face)
  const holder = face >= 200 ? holders.craft : face >= 100 ? holders.carrier : undefined
  return holder ? { tone: behind.tone, ...holder } : behind
}

/** Keeps the emblem and says what kind of place it stands for. */
export function faceFor(role: Stop['role'] | undefined, place: number): number {
  return place + (role === 'carrier' ? 104 : role === 'craft' ? 200 : 0)
}

/**
 * A place keeps its emblem from one visit to the next, wherever it stands in the list.
 * Two places on one page only share an emblem once all of them are in use.
 */
export function emblem(label: string, taken: ReadonlySet<number>): number {
  let hash = 2_166_136_261
  for (const letter of label) hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 16_777_619)
  const first = ((hash ^ (hash >>> 13)) >>> 0) % worlds.length
  for (let step = 0; step < worlds.length; step++) {
    const face = (first + step) % worlds.length
    if (!taken.has(face)) return face
  }
  return first
}
