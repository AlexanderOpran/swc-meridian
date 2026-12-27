import equipment from './assets/equipment.png'

// Each entry is an original object on a transparent 1536 × 1024 sheet.
const bounds = {
  scanner: [107, 15, 335, 466],
  respirator: [535, 45, 417, 416],
  carryCase: [1028, 77, 475, 334],
  cell: [103, 540, 286, 446],
  gauntlet: [529, 541, 432, 441],
  beacon: [1056, 518, 395, 458],
} as const

const atlas = new Image()
atlas.src = equipment
await atlas.decode()

// Native inventory integration expects ordinary img elements. Prepare a
// single reusable URL per fictional item type, entirely in this preview tab.
async function prepare([x, y, width, height]: readonly [number, number, number, number]) {
  const side = Math.ceil(Math.max(width, height) / 0.9)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is required for the local inventory artwork.')
  context.drawImage(
    atlas,
    x - 2,
    y - 2,
    width + 4,
    height + 4,
    Math.round((side - width) / 2) - 2,
    Math.round((side - height) / 2) - 2,
    width + 4,
    height + 4,
  )
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve))
  if (!blob) throw new Error('Unable to prepare the local inventory artwork.')
  return URL.createObjectURL(blob)
}

const urls = new Map(
  await Promise.all(
    Object.entries(bounds).map(async ([name, box]) => [name, await prepare(box)] as const),
  ),
)
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    for (const url of urls.values()) URL.revokeObjectURL(url)
  })

export function illustration(kind: keyof typeof bounds): string {
  const url = urls.get(kind)
  if (!url) throw new Error('Unknown fixture artwork.')
  return url
}
