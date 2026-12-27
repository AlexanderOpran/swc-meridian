// Only the preview draws these marks. Their aspect ratio and hatch distinguish
// the six fixture types when checking that a row and its inspector agree.
export function paintPlaceholder(canvas: HTMLCanvasElement, index: number) {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is required for inventory previews.')
  const { width, height } = canvas
  context.clearRect(0, 0, width, height)
  context.save()
  context.translate(width / 2, height / 2)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.lineWidth = 8
  context.strokeStyle = '#667f92'
  context.globalAlpha = 0.55
  context.beginPath()
  for (const x of [-width / 3, width / 3]) {
    for (const y of [-height / 3, height / 3]) {
      context.moveTo(x * 0.72, y)
      context.lineTo(x, y)
      context.lineTo(x, y * 0.72)
    }
  }
  context.stroke()

  const count = (index % 3) + 1
  const slant = index < 3 ? 22 : -22
  context.globalAlpha = 1
  context.lineWidth = 13
  context.beginPath()
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 38
    context.moveTo(x - slant, 42)
    context.lineTo(x + slant, -42)
  }
  context.stroke()
  context.restore()
}
