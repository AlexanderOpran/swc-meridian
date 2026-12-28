<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { Fight, type Palette, type Tone } from './fight'
import { same, type GroundMap, type Spot } from './model'

const props = defineProps<{
  map: GroundMap
  /** The side of a square on the screen, in pixels. */
  unit: number
}>()
const canvas = ref<HTMLCanvasElement>()

function toneAt(spot: Spot): Tone {
  if (same(spot, props.map.here)) return 'own'
  const there = props.map.contacts.filter(({ at }) => same(at, spot))
  if (there.some(({ stance }) => stance === 'enemy')) return 'foe'
  return there.some(({ stance }) => stance === 'friend') ? 'own' : 'other'
}

function paletteOf(element: Element): Palette {
  const style = getComputedStyle(element)
  const color = (name: string) => {
    const [r = 255, g = 255, b = 255] = style
      .getPropertyValue(name)
      .trim()
      .split(/\s+/u)
      .map(Number)
    return [r, g, b] as const
  }
  return {
    own: color('--shot-own'),
    foe: color('--shot-foe'),
    other: color('--shot-other'),
    fire: color('--shot-fire'),
    core: color('--shot-core'),
    smoke: color('--shot-smoke'),
    glow: style.getPropertyValue('--shot-glow').trim() === '1',
  }
}

/** Runs only while somebody can see it: not in a hidden tab, and not scrolled out of view. */
watchEffect(
  (cleanup) => {
    const target = canvas.value
    const context = target?.getContext('2d')
    const { map, unit } = props
    if (!target || !context || !unit) return
    const density = Math.min(2, window.devicePixelRatio || 1)
    target.width = Math.round(map.columns * unit * density)
    target.height = Math.round(map.rows * unit * density)
    const palette = paletteOf(target)
    const fight = new Fight(map.shots, map.bursts, toneAt)
    let frame = 0
    let clock = 0
    let last: number | null = null
    let near = true
    const paint = (time: number) => {
      // After a pause the fight goes on where it was. A slow frame never skips ahead.
      if (last !== null) clock += Math.min(0.05, (time - last) / 1000)
      last = time
      fight.step(clock)
      context.clearRect(0, 0, target.width, target.height)
      fight.draw(context, clock, unit * density, palette)
      frame = requestAnimationFrame(paint)
    }
    const settle = () => {
      const run = near && !document.hidden
      target.toggleAttribute('data-running', run)
      if (run && !frame) frame = requestAnimationFrame(paint)
      else if (!run) {
        cancelAnimationFrame(frame)
        frame = 0
        last = null
      }
    }
    const seen = new IntersectionObserver((entries) => {
      near = entries.at(-1)?.isIntersecting ?? true
      settle()
    })
    seen.observe(target)
    document.addEventListener('visibilitychange', settle)
    settle()
    cleanup(() => {
      cancelAnimationFrame(frame)
      seen.disconnect()
      document.removeEventListener('visibilitychange', settle)
    })
  },
  { flush: 'post' },
)
</script>

<template>
  <canvas ref="canvas" class="fight" aria-hidden="true"></canvas>
</template>
