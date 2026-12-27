import { paintPlaceholder } from './placeholder'

// Keep ordinary img elements. Only encode a fresh, preview-owned canvas.
function placeholder(index: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 400
  paintPlaceholder(canvas, index)
  return canvas.toDataURL()
}

const urls = {
  scanner: placeholder(0),
  respirator: placeholder(1),
  carryCase: placeholder(2),
  cell: placeholder(3),
  gauntlet: placeholder(4),
  beacon: placeholder(5),
}

export function illustration(kind: keyof typeof urls): string {
  return urls[kind]
}
