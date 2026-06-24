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

const licensePreview = ref<string | null>(null)
const licenseInput = ref<HTMLInputElement | null>(null)
function pickLicense() { licenseInput.value?.click() }
function onLicense(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0] ?? null
  if (licensePreview.value) URL.revokeObjectURL(licensePreview.value)
  licensePreview.value = file ? URL.createObjectURL(file) : null
  emit('update:modelValue', { ...props.modelValue, license_file: file })
}
function removeLicense() {
  if (licensePreview.value) URL.revokeObjectURL(licensePreview.value)
  licensePreview.value = null
  if (licenseInput.value) licenseInput.value.value = ''
  emit('update:modelValue', { ...props.modelValue, license_file: null })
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
    <h2 class="text-xl font-bold text-dark text-center">Tu perfil profesional</h2>

    <AppInput
      :model-value="modelValue.professional_title"
      label="Título profesional"
      placeholder="Ej: Electricista matriculado"
      required
      @update:model-value="update('professional_title', $event)"
    />

    <!-- Certificado de matrícula -->
    <div>
      <label class="text-sm font-medium text-azul-medio block mb-1.5">
        Certificado de matrícula <span class="text-xs font-normal text-azul-medio/60">(opcional)</span>
      </label>
      <input ref="licenseInput" type="file" accept="image/*" class="hidden" @change="onLicense" />

      <div
        v-if="!licensePreview"
        class="cursor-pointer border-2 border-dashed border-azul-medio/30 rounded-xl p-4 flex items-center gap-3 active:scale-[0.99] transition-transform"
        @click="pickLicense"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="text-azul-medio shrink-0">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" />
        </svg>
        <div>
          <p class="text-sm font-medium text-dark">Subí tu certificado</p>
          <p class="text-xs text-azul-medio">Foto o imagen de tu matrícula</p>
        </div>
      </div>

      <div v-else class="relative">
        <img :src="licensePreview" class="w-full max-h-52 object-cover rounded-xl border border-azul-medio/15" alt="Certificado" />
        <button
          type="button"
          class="absolute top-2 right-2 w-7 h-7 rounded-full bg-dark/70 text-white flex items-center justify-center"
          @click="removeLicense"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
        </button>
      </div>
    </div>

    <div>
      <label class="text-sm font-medium text-azul-medio block mb-2">
        Rubros de trabajo <span class="text-terracota">*</span>
      </label>
      <AppSpinner v-if="loadingCats" size="sm" />
      <div v-else class="flex flex-col gap-2">
        <label
          v-for="cat in categories"
          :key="cat.id"
          class="flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors"
          :class="modelValue.category_ids.includes(cat.id)
            ? 'border-terracota bg-terracota/5'
            : 'border-azul-medio/20 bg-white hover:border-terracota/40'"
        >
          <input
            type="checkbox"
            :checked="modelValue.category_ids.includes(cat.id)"
            class="accent-terracota w-4 h-4"
            @change="toggleCategory(cat.id)"
          />
          <span class="text-sm font-medium text-dark">{{ cat.name }}</span>
          <span v-if="cat.description" class="text-xs text-azul-medio ml-auto">{{ cat.description }}</span>
        </label>
      </div>
    </div>

    <div>
      <label class="text-sm font-medium text-azul-medio block mb-1">Descripción <span class="text-xs font-normal">(opcional)</span></label>
      <textarea
        :value="modelValue.description"
        rows="3"
        placeholder="Contá tu experiencia, especialidades, etc."
        class="w-full rounded-md border border-azul-medio/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        @input="update('description', ($event.target as HTMLTextAreaElement).value)"
      />
    </div>
  </div>
</template>
