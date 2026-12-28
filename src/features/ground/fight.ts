import { same, type Shot, type Spot } from './model'

/** Who fires: the player's own side, the other one, or somebody the page doesn't place. */
export type Tone = 'own' | 'foe' | 'other'

type Color = readonly [number, number, number]
export interface Palette {
  readonly own: Color
  readonly foe: Color
  readonly other: Color
  readonly fire: Color
  readonly core: Color
  readonly smoke: Color
  /** Light adds up on dark ground. On bright ground it would only wash out. */
  readonly glow: boolean
}

interface Bolt {
  readonly from: Spot
  readonly to: Spot
  readonly tone: Tone
  readonly born: number
  readonly flight: number
}
interface Spark {
  readonly at: Spot
  readonly turn: number
  readonly speed: number
  readonly tone: Tone | 'fire'
  readonly born: number
  readonly life: number
}
interface Blast {
  readonly at: Spot
  readonly tone: Tone | 'fire'
  readonly size: number
  readonly born: number
  readonly life: number
}
interface Gun {
  readonly from: Spot
  readonly to: Spot
  readonly tone: Tone
  next: number
  left: number
}

/** Squares in a second. Fast enough to read as fire, slow enough for the eye to follow. */
const speed = 11
const beat = 0.105

/**
 * The fight as light: volleys that cross, a flash at the muzzle, a ring and sparks where a bolt
 * ends. It only knows which squares fire at each other. No bolt stands for a hit or for damage,
 * because the page says nothing about either.
 */
export class Fight {
  private readonly guns: Gun[]
  private readonly fires: { readonly at: Spot; next: number }[]
  private bolts: Bolt[] = []
  private sparks: Spark[] = []
  private blasts: Blast[] = []

  constructor(
    shots: readonly Shot[],
    bursts: readonly Spot[],
    toneAt: (spot: Spot) => Tone,
    private readonly random: () => number = Math.random,
  ) {
    // Whoever fired may have walked on since. Against the player's side it was still the other one.
    const against = (spot: Spot, target: Spot): Tone => {
      const tone = toneAt(spot)
      return tone === 'other' && toneAt(target) === 'own' ? 'foe' : tone
    }
    this.guns = shots.flatMap(({ from, to }, index) => {
      // Two sides in one square stand apart in it, or nothing would fly.
      const shift = same(from, to) ? 0.3 : 0
      const a = { x: from.x + 0.5 - shift, y: from.y + 0.5 + shift }
      const b = { x: to.x + 0.5 + shift, y: to.y + 0.5 - shift }
      const start = index * 0.31
      return [
        { from: a, to: b, tone: against(from, to), next: start, left: 3 },
        { from: b, to: a, tone: against(to, from), next: start + 0.55, left: 2 },
      ]
    })
    this.fires = bursts.map(({ x, y }, index) => ({
      at: { x: x + 0.5, y: y + 0.5 },
      next: 0.6 + index * 0.45,
    }))
  }

  get load(): number {
    return this.bolts.length + this.sparks.length + this.blasts.length
  }

  private near({ x, y }: Spot, reach: number): Spot {
    return { x: x + (this.random() - 0.5) * reach, y: y + (this.random() - 0.5) * reach }
  }

  private burst(at: Spot, tone: Spark['tone'], now: number, size: number, count: number) {
    this.blasts.push({ at, tone, size, born: now, life: 0.28 + size * 0.3 })
    for (let index = 0; index < count; index++)
      this.sparks.push({
        at,
        tone,
        turn: this.random() * Math.PI * 2,
        speed: (0.8 + this.random() * 1.8) * (0.6 + size * 0.5),
        born: now,
        life: 0.2 + this.random() * 0.3,
      })
  }

  /** Moves everything on to a moment, in seconds. */
  step(now: number): void {
    for (const gun of this.guns) {
      if (now < gun.next) continue
      const to = this.near(gun.to, 0.62)
      const from = this.near(gun.from, 0.3)
      const flight = Math.max(0.09, Math.hypot(to.x - from.x, to.y - from.y) / speed)
      this.bolts.push({ from, to, tone: gun.tone, born: now, flight })
      gun.left -= 1
      gun.next = now + (gun.left > 0 ? beat : 0.75 + this.random() * 0.95)
      if (gun.left <= 0) gun.left = 2 + Math.floor(this.random() * 3)
    }
    for (const fire of this.fires) {
      if (now < fire.next) continue
      this.burst(this.near(fire.at, 0.7), 'fire', now, 1.3, 15)
      fire.next = now + 1.5 + this.random() * 1.3
    }
    const flying: Bolt[] = []
    for (const bolt of this.bolts)
      if (now - bolt.born < bolt.flight) flying.push(bolt)
      else this.burst(bolt.to, bolt.tone, now, 0.42, 5)
    this.bolts = flying
    this.sparks = this.sparks.filter(({ born, life }) => now - born < life)
    this.blasts = this.blasts.filter(
      ({ born, life, tone }) => now - born < life * (tone === 'fire' ? 3 : 1),
    )
  }

  /** Paints the moment. One unit is the side of a square. */
  draw(context: CanvasRenderingContext2D, now: number, unit: number, palette: Palette): void {
    const paint = ([r, g, b]: Color, alpha: number) =>
      `rgb(${r} ${g} ${b} / ${Math.max(0, Math.min(1, alpha))})`
    const glow = ({ x, y }: Spot, radius: number, color: Color, alpha: number) => {
      const light = context.createRadialGradient(
        x * unit,
        y * unit,
        0,
        x * unit,
        y * unit,
        radius * unit,
      )
      light.addColorStop(0, paint(color, alpha))
      light.addColorStop(0.4, paint(color, alpha * 0.36))
      light.addColorStop(1, paint(color, 0))
      context.fillStyle = light
      context.fillRect(
        (x - radius) * unit,
        (y - radius) * unit,
        radius * 2 * unit,
        radius * 2 * unit,
      )
    }
    const stroke = (a: Spot, b: Spot, width: number, style: string | CanvasGradient) => {
      context.strokeStyle = style
      context.lineWidth = Math.max(1, width * unit)
      context.beginPath()
      context.moveTo(a.x * unit, a.y * unit)
      context.lineTo(b.x * unit, b.y * unit)
      context.stroke()
    }
    context.save()
    context.lineCap = 'round'

    // Smoke darkens the ground, so it goes below the light.
    for (const { at, born, life, tone } of this.blasts) {
      const age = (now - born) / (life * 3)
      if (tone !== 'fire' || age > 1) continue
      const drift = { x: at.x + age * 0.12, y: at.y - age * 0.34 }
      glow(drift, 0.3 + age * 0.5, palette.smoke, 0.5 * (1 - age) * Math.min(1, age * 6))
    }
    context.globalCompositeOperation = palette.glow ? 'lighter' : 'source-over'

    for (const { at, born, life, size, tone } of this.blasts) {
      const age = (now - born) / life
      if (age > 1) continue
      const color = palette[tone]
      const fade = (1 - age) ** 2
      glow(at, size * (0.75 + age * 0.5), color, 0.85 * fade)
      glow(at, size * 0.32, palette.core, 0.95 * fade)
      context.strokeStyle = paint(color, 0.8 * fade)
      context.lineWidth = Math.max(1, 0.09 * unit * size * (1 - age * 0.6))
      context.beginPath()
      context.arc(
        at.x * unit,
        at.y * unit,
        size * (0.16 + 0.74 * (1 - (1 - age) ** 3)) * unit,
        0,
        7,
      )
      context.stroke()
    }

    for (const { at, turn, speed: pace, born, life, tone } of this.sparks) {
      const age = (now - born) / life
      const far = pace * life * (1 - (1 - age) ** 2) * 0.55
      const tail = Math.max(0, far - 0.16 * (1 - age))
      const place = (length: number) => ({
        x: at.x + Math.cos(turn) * length,
        y: at.y + Math.sin(turn) * length,
      })
      stroke(
        place(tail),
        place(far),
        0.045,
        paint(age < 0.4 ? palette.core : palette[tone], 1 - age),
      )
    }

    for (const { from, to, tone, born, flight } of this.bolts) {
      const color = palette[tone]
      const age = (now - born) / flight
      const length = Math.hypot(to.x - from.x, to.y - from.y)
      const place = (part: number) => ({
        x: from.x + (to.x - from.x) * part,
        y: from.y + (to.y - from.y) * part,
      })
      const head = place(age)
      const tail = place(Math.max(0, age - 0.85 / Math.max(length, 0.85)))
      const flash = 1 - (now - born) / 0.09
      if (flash > 0) {
        glow(from, 0.62, color, 0.9 * flash)
        glow(from, 0.24, palette.core, flash)
      }
      const trail = (alpha: number, shade: Color) => {
        const light = context.createLinearGradient(
          tail.x * unit,
          tail.y * unit,
          head.x * unit,
          head.y * unit,
        )
        light.addColorStop(0, paint(shade, 0))
        light.addColorStop(1, paint(shade, alpha))
        return light
      }
      stroke(tail, head, 0.3, trail(0.26, color))
      stroke(tail, head, 0.14, trail(0.95, color))
      stroke(tail, head, 0.055, trail(1, palette.core))
      glow(head, 0.34, color, 0.6)
    }
    context.restore()
  }
}
