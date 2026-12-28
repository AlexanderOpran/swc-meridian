import { beforeEach, describe, expect, it } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import {
  keepShape,
  plainShape,
  readShape,
  recallShape,
  type Shape,
} from '../../src/integration/shape'

const page = (address: string) => new URL(address, 'https://www.swcombine.com')
const shape = (changes: Partial<Shape> = {}): Shape => ({
  width: window.innerWidth,
  height: 768,
  left: 88,
  top: 50,
  native: false,
  marks: [
    [100, 70, 240, 80, 8, 0],
    [116, 84, 64, 64, 6, 5, 4077718193],
  ],
  ...changes,
})
const keys = async () => Object.keys(await fakeBrowser.storage.session.get(null))

beforeEach(() => {
  fakeBrowser.reset()
})

describe('the shape of a page', () => {
  it('is read only if every part of it is a number in bounds', () => {
    expect(readShape(shape())).toEqual(shape())
    const [mark = []] = shape().marks
    const wrong: unknown[] = [
      null,
      'shape',
      { ...shape(), marks: undefined },
      { ...shape(), native: 'yes' },
      { ...shape(), width: 0 },
      { ...shape(), marks: [mark.slice(0, 5)] },
      { ...shape(), marks: [[...mark, 1, 1]] },
      { ...shape(), marks: [['100', ...mark.slice(1)]] },
      { ...shape(), marks: [[NaN, ...mark.slice(1)]] },
      { ...shape(), marks: [[1e9, ...mark.slice(1)]] },
      { ...shape(), marks: [[...mark.slice(0, 5), 9]] },
      { ...shape(), marks: Array.from({ length: 901 }, () => mark) },
    ]
    for (const input of wrong) expect(readShape(input)).toBeNull()
  })

  it('drops everything it does not know', () => {
    expect(readShape({ ...shape(), title: 'Morning Tern' })).toEqual(shape())
  })

  it('belongs to a page of the menus, however its address is written', async () => {
    await keepShape(page('/members/position/index.php?action=Travel'), shape())
    expect(await keys()).toEqual(['shape:/members/position/|action=travel'])
    expect(await recallShape(page('/members/position/?action=travel'))).toEqual(shape())
    expect(await recallShape(page('/members/position/?action=Scanner'))).toBeNull()
  })

  it.each([
    '/members/cockpit/?shipID=12345',
    '/members/position/index.php?action=Travel&id=12345',
    '/members/messages/?view=Halden%20Roe',
    `/members/messages/?view=${'x'.repeat(31)}`,
  ])('is never kept for a page about one thing, like %s', async (address) => {
    await keepShape(page(address), shape())
    expect(await recallShape(page(address))).toBeNull()
    expect(await keys()).toEqual([])
  })

  it('is used only in a window of the same width', async () => {
    const address = page('/members/cockpit/')
    await keepShape(address, shape({ width: window.innerWidth + 1 }))
    expect(await recallShape(address)).toBeNull()
  })

  it('has a plain version that fits every window', () => {
    const { innerWidth } = window
    try {
      for (const width of [390, 683, 1366, 1920]) {
        window.innerWidth = width
        const plain = plainShape(width < 980 ? 0 : 88, 50)
        expect(readShape(plain)).toEqual(plain)
        for (const [x, , w] of plain.marks) expect(x + w).toBeLessThanOrEqual(width)
      }
    } finally {
      window.innerWidth = innerWidth
    }
  })
})
