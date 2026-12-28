import type { InjectionKey } from 'vue'

/** Shows the original page and moves the focus to the key that leads back. */
export const originalKey: InjectionKey<() => Promise<void>> = Symbol('original page')
