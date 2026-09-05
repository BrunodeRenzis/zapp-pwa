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

function selectCategory(e: Event) {
  const id = (e.target as HTMLSelectElement).value
  update('category_ids', id ? [id] : [])
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h2 class="text-xl font-bold text-dark text-center">Tu perfil profesional</h2>
    <!-- TODO Agregar estilos -->
    <!-- TODO Agregar logica para ocultar inputs que contengan btns de si o no. En caso de seleccionar no, el formulario debe mandar un no en ese campo -->
    <!-- TODO Agregar filas nuevas a la tabla correspondiente en supabase en caso de que estemos de acuerdo en que este formato de certificacion se queda -->
    <!-- <fieldset>
      <label for="accreditation_type">Seleccione el tipo de acreditación</label>
      <select name="accreditation_type" id="accreditation_type">
        <option value="empty" selected>Seleccione una opción</option>
        <option value="Matricula">Matricula</option>
        <option value="Certificacion">Certificación</option>
        <option value="Formacion-Profesional">Formación profesional</option>
      </select>
    </fieldset>

    <fieldset>
      <label for="issuing_institution">Organismo emisor de la acreditación</label>
      <select name="issuing_institution" id="issuing_institution">
        <option value="empty" selected>Seleccione una opción</option>
        <option value="COPIME">COPIME</option>
        <option value="IERIC">IERIC</option>
        <option value="MetroGAS">MetroGAS</option>
      </select>
    </fieldset>

    <fieldset>
      <label for="issuing_institution">Título de la acreditación</label>
      <input type="text" name="issuing_institution" id="issuing_institution" placeholder="Ej: Electricista Matriculado">
    </fieldset>

    <div class="container_input">
      <div class="container_text_btns">
        <p class="text_container">Contás con numero de matricula?</p>
        <button class="btn">Si</button>
        <button class="btn">No</button>
      </div>

      <fieldset>
        <label for="registration_number">Numero de matricula</label>
        <input type="text" name="registration_number" id="registration_number" placeholder="Ej: 224367">
      </fieldset>
    </div>

    <fieldset>
      <label for="professional_category">Ingrese su categoría o nivel</label>
      <input type="text" name="professional_category" id="professional_category" placeholder="Ej: 2ª categoría">
    </fieldset>

    <fieldset>
      <label for="issuing_date">Ingrese la fecha de emisión de su acreditación</label>
      <input type="date" name="issuing_date" id="issuing_date">
    </fieldset>

    <fieldset>
      <label for="expiration_date">Ingrese la fecha de vencimiento de su acreditación</label>
      <input type="date" name="expiration_date" id="expiration_date">
    </fieldset>

    <fieldset>
      <label for="verification_link">Link de verificación oficial</label>
      <input type="text" name="verification_link" id="verification_link">
    </fieldset>

    <fieldset>
      <label class="text-sm font-medium text-azul-medio block mb-1.5">
        Subir certificado/matricula <span class="text-xs font-normal text-azul-medio/60">(opcional)</span>
      </label>
      <input ref="licenseInput" type="file" accept="image/*" class="hidden" @change="onLicense" />
    </fieldset> -->


    <!-- Certificado de matrícula -->
     <AppInput
      :model-value="modelValue.professional_title"
      label="Título de la acreditación"
      placeholder="Ej: Electricista matriculado"
      name="professional_title"
      required
      @update:model-value="update('professional_title', $event)"
    />
    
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
        Rubro principal <span class="text-terracota">*</span>
      </label>
      <AppSpinner v-if="loadingCats" size="sm" />
      <select
        v-else
        :value="modelValue.category_ids[0] ?? ''"
        class="w-full rounded-md border border-azul-medio/25 bg-white px-3 py-2.5 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-azul-acero"
        @change="selectCategory"
      >
        <option value="" disabled>Seleccione su rubro principal, luego podrá agregar otros.</option>
        <option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
      </select>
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
