import { computed, reactive, watch } from 'vue'
import { useRoute, type RouteLocationNormalizedLoaded } from 'vue-router'

// Última sección principal visitada, por rol. Persiste mientras la app está
// abierta (aunque el layout se vuelva a montar).
const lastSection = reactive<Record<string, string | undefined>>({})

/**
 * Qué pestaña de la barra de abajo se marca. Las pantallas principales marcan
 * la suya; las internas (detalle de un trabajo, planes, perfil de otro
 * usuario…) marcan la sección desde la que se llegó. Si se entró directo por
 * un link y no hay sección previa, se usa `fallback`.
 */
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
