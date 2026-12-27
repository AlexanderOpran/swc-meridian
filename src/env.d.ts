/// <reference types="vite/client" />

declare const __MERIDIAN_BUILD__: string

// Standalone TypeScript tools need a module boundary for SFC imports. vue-tsc
// resolves the actual component and checks its props, emits and template.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent
  export default component
}
