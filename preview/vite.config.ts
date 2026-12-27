import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { deny } from '../scripts/vite-privacy.ts'

export default defineConfig({
  root: import.meta.dirname,
  publicDir: false,
  plugins: [vue()],
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    fs: { allow: [resolve(import.meta.dirname, '..')], deny },
  },
})
