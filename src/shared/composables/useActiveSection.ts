import { computed, reactive, watch } from 'vue'
import { useRoute, type RouteLocationNormalizedLoaded } from 'vue-router'

const lastSection = reactive<Record<string, string | undefined>>({})

export function useActiveSection(
  scope: string,
  sectionOf: (name: string) => string | null,
  fallback: (route: RouteLocationNormalizedLoaded) => string
) {
  const route = useRoute()

  watch(
    () => route.name,
    () => {
      const section = sectionOf(String(route.name ?? ''))
      if (section) lastSection[scope] = section
    },
    { immediate: true }
  )

  return computed(() => sectionOf(String(route.name ?? '')) ?? lastSection[scope] ?? fallback(route))
}
