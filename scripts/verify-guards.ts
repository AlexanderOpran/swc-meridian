import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Proves that the linters and the type check still reject known mistakes, with two broken files.
const directory = mkdtempSync(join('src', 'quality-probes-'))
const ts = join(directory, 'promise.ts')
const vue = join(directory, 'TemplateProbe.vue')

function verify(binary: string, args: string[], expected: RegExp): void {
  const result = spawnSync(process.execPath, [join('node_modules', binary), ...args], {
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
    windowsHide: true,
  })
  const output = result.stdout + result.stderr
  if ((result.status !== 1 && result.status !== 2) || !expected.test(output)) {
    throw new Error(`${binary} missed ${expected}\n${output}`)
  }
  console.log(`Verified ${binary.split('/')[0]} rejected ${expected.source}`)
}

try {
  writeFileSync(ts, 'Promise.resolve(42)\n')
  writeFileSync(
    vue,
    `<script setup lang="ts">
const ships = ['Kestrel']
</script>
<template>
  <ul><li v-for="ship in ships">{{ ship }}{{ missingVessel }}</li></ul>
</template>
<style>
li { unknown-ship-property: red; }
</style>
`,
  )
  verify(
    'oxlint/bin/oxlint',
    ['--type-aware', '--deny-warnings', '--report-unused-disable-directives', ts],
    /no-floating-promises/,
  )
  verify('vue-tsc/bin/vue-tsc.js', ['--noEmit'], /TS2339: Property 'missingVessel'/)
  verify('eslint/bin/eslint.js', ['--max-warnings', '0', vue], /vue\/require-v-for-key/)
  verify('stylelint/bin/stylelint.mjs', ['--max-warnings', '0', vue], /property-no-unknown/)
} finally {
  for (const file of [vue, ts]) rmSync(file, { force: true })
  rmdirSync(directory)
}
