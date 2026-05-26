<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { RegisterProfessionalForm } from '@/modules/auth/types'
import type { ServiceCategory } from '@/types/database'
import { supabase } from '@/lib/supabase'
import AppInput from '@/shared/components/AppInput.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const props = defineProps<{ modelValue: RegisterProfessionalForm }>()
const emit = defineEmits<{ 'update:modelValue': [v: RegisterProfessionalForm] }>()

const categories = ref<ServiceCategory[]>([])
const loadingCats = ref(true)

onMounted(async () => {
  const { data } = await supabase
    .from('service_categories')
    .select('*')
    .eq('is_active', true)
    .order('name')
  categories.value = data ?? []
  loadingCats.value = false
})

function update(field: keyof RegisterProfessionalForm, value: string | string[]) {
  emit('update:modelValue', { ...props.modelValue, [field]: value })
}

function toggleCategory(id: string) {
  const current = props.modelValue.category_ids
  const updated = current.includes(id)
    ? current.filter(c => c !== id)
    : [...current, id]
  update('category_ids', updated)
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h2 class="text-xl font-bold text-dark">Tu perfil profesional</h2>

    <AppInput
      :model-value="modelValue.professional_title"
      label="Título profesional"
      placeholder="Ej: Electricista matriculado"
      required
      @update:model-value="update('professional_title', $event)"
    />

    <div>
      <label class="text-sm font-medium text-azul-gris block mb-2">
        Rubros de trabajo <span class="text-terracota">*</span>
      </label>
      <AppSpinner v-if="loadingCats" size="sm" />
      <div v-else class="flex flex-col gap-2">
        <label
          v-for="cat in categories"
          :key="cat.id"
          class="flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors"
          :class="modelValue.category_ids.includes(cat.id)
            ? 'border-terracota bg-orange-50'
            : 'border-azul-gris/20 bg-white hover:border-terracota/40'"
        >
          <input
            type="checkbox"
            :checked="modelValue.category_ids.includes(cat.id)"
            class="accent-terracota w-4 h-4"
            @change="toggleCategory(cat.id)"
          />
          <span class="text-sm font-medium text-dark">{{ cat.name }}</span>
          <span v-if="cat.description" class="text-xs text-azul-gris ml-auto">{{ cat.description }}</span>
        </label>
      </div>
    </div>

    <div>
      <label class="text-sm font-medium text-azul-gris block mb-1">Descripción <span class="text-xs font-normal">(opcional)</span></label>
      <textarea
        :value="modelValue.description"
        rows="3"
        placeholder="Contá tu experiencia, especialidades, etc."
        class="w-full rounded-md border border-azul-gris/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        @input="update('description', ($event.target as HTMLTextAreaElement).value)"
      />
    </div>
  </div>
</template>
