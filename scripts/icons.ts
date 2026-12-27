import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Resvg } from '@resvg/resvg-js'

const source = readFileSync('src/assets/mark.svg', 'utf8')
const inset = source.replace(
  /<svg[^>]*>/,
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 48 48"><rect x="-4" y="-4" width="48" height="48" rx="11" fill="#101e29"/>',
)
mkdirSync('public/icon', { recursive: true })
for (const size of [16, 32, 48, 128]) {
  const renderer = new Resvg(inset, { fitTo: { mode: 'width', value: size } })
  const file = `public/icon/${size}.png`
  writeFileSync(file, renderer.render().asPng())
  // Keep the SVG source discoverable when the icon travels with the extension.
  execFileSync(process.execPath, [
    resolve('node_modules/impeccable/cli/bin/cli.js'),
    'embed-prompt',
    file,
    '--prompt-file',
    'src/assets/mark.origin.txt',
  ])
}
