import { computed, nextTick, ref, type Ref } from 'vue'
import type { FieldError } from '@/shared/utils/validation'

export function useFormErrors<K extends string>(rules: Record<K, () => FieldError>) {
  const touched = ref({}) as Ref<Partial<Record<K, boolean>>>
  const submitted = ref(false)
  const keys = Object.keys(rules) as K[]

  const allErrors = computed(() => {
    const out = {} as Record<K, FieldError>
    for (const k of keys) out[k] = rules[k]()
    return out
  })

  const errors = computed(() => {
    const out = {} as Record<K, FieldError>
    for (const k of keys) out[k] = submitted.value || touched.value[k] ? allErrors.value[k] : undefined
    return out
  })

  const isValid = computed(() => keys.every(k => !allErrors.value[k]))

  function touch(field: K) {
    if (!touched.value[field]) touched.value = { ...touched.value, [field]: true }
  }

  async function validate(): Promise<boolean> {
    submitted.value = true
    if (isValid.value) return true
    await nextTick()
    const first = document.querySelector<HTMLElement>('[aria-invalid="true"]')
    first?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    first?.focus({ preventScroll: true })
    return false
  }

  function reset() {
    touched.value = {}
    submitted.value = false
  }

  return { errors, isValid, touch, validate, reset }
}
