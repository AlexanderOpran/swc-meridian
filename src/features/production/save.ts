import { computed, ref, watch } from 'vue'
import type { Notice } from '../../adapters/controls'
import type { ProjectForm } from './model'

/**
 * Saves through the page's own form. The browser can't show its message on the covered original, so
 * a rejected value is explained here.
 */
export function useSave(
  form: () => ProjectForm | null | undefined,
  notice: () => Notice | null | undefined,
) {
  const problem = ref('')
  /** Names of the empty fields. */
  const blank = ref<readonly string[]>([])
  /**
   * Field values come from the original form, which Vue can't
   * watch, so this runs after every input.
   */
  const check = () => {
    const empty = form()?.fields.filter(({ enabled, value }) => enabled && !value.trim()) ?? []
    blank.value = empty.map(({ label }) => label)
  }
  const settle = () => {
    problem.value = ''
    check()
  }
  watch(() => !!form(), settle)
  watch(form, check, { immediate: true })
  const save = () => {
    const open = form()
    problem.value = open?.fields.map((field) => field.problem).find(Boolean) ?? ''
    if (!problem.value) open?.save.press()
    return !problem.value
  }
  return {
    settle,
    save,
    /** Only empty fields disable the button. The game decides whether a value is valid. */
    ready: computed(() => !!form()?.save.enabled && !blank.value.length),
    blank,
    refusal: computed(() => {
      if (problem.value) return { text: problem.value, own: true }
      const words = notice()
      return words?.warning ? { text: words.text, own: false } : null
    }),
  }
}
