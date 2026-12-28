import { computed, ref, watch } from 'vue'
import type { Notice } from '../../adapters/controls'
import type { ProjectForm } from './model'

/**
 * The browser checks the original form before the game does, and it can't point at a field that
 * is out of sight. So a value outside the field's own limits gets its answer here.
 */
export function useSave(
  form: () => ProjectForm | null | undefined,
  notice: () => Notice | null | undefined,
) {
  const problem = ref('')
  /** The names of the fields that hold nothing. */
  const blank = ref<readonly string[]>([])
  /** The value of a field is read from the original, which nothing here can watch. */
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
    /** An empty field holds the key back. Whether a value is right is for the game to say. */
    ready: computed(() => !!form()?.save.enabled && !blank.value.length),
    blank,
    refusal: computed(() => {
      if (problem.value) return { text: problem.value, own: true }
      const words = notice()
      return words?.warning ? { text: words.text, own: false } : null
    }),
  }
}
