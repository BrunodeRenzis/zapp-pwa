<script setup lang="ts">
import { ref, onMounted, reactive, computed, watch } from 'vue'
import type { RegisterProfessionalForm } from '@/modules/auth/types'
import type { ServiceCategory } from '@/types/database'
import { supabase } from '@/lib/supabase'
import AppInput from '@/shared/components/AppInput.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'
import CategoryPicker from '@/shared/components/CategoryPicker.vue'

const props = defineProps<{ modelValue: RegisterProfessionalForm }>()
const emit = defineEmits<{ 'update:modelValue': [v: RegisterProfessionalForm] }>()

const categories = ref<ServiceCategory[]>([])
const loadingCats = ref(true)

const fieldVisibility = reactive({
  expiration_date: false,
  registration_number: false,
  professional_category_number: false,
  verification_link: false,
  description: false,
})

const isAccreditationTypeOther = computed(() => props.modelValue.accreditation_type === 'Otro')
const isIssuingInstitutionOther = computed(() => props.modelValue.issuing_institution === 'Otro')

// Al tocar "No", limpiamos el/los campo(s) asociados en el estado del form.
// Así, cuando llegue el momento de mandar a Supabase, ya no queda data vieja "fantasma".
watch(() => fieldVisibility.expiration_date, (visible) => {
  if (!visible) {
    update('issuing_date', '')
    update('expiration_date', '')
  }
})

watch(() => fieldVisibility.registration_number, (visible) => {
  if (!visible) update('registration_number', '')
})

watch(() => fieldVisibility.professional_category_number, (visible) => {
  if (!visible) update('professional_category_number', '')
})

watch(() => fieldVisibility.verification_link, (visible) => {
  if (!visible) update('verification_link', '')
})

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

function selectChange(field: keyof RegisterProfessionalForm) {
  return (e: Event) => update(field, (e.target as HTMLSelectElement).value)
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

function selectCategory(id: string) {
  update('category_ids', id ? [id] : [])
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <h2 class="text-xl font-bold text-dark text-center">Tu perfil profesional</h2>
    <!-- TODO Agregar filas nuevas a la tabla correspondiente en supabase en caso de que estemos de acuerdo en que este formato de certificacion se queda -->
    <div>
      <label class="text-sm font-medium text-azul-medio block mb-2">
        Rubro principal <span class="text-terracota">*</span>
      </label>
      <p class="text-xs text-azul-medio/70 -mt-1 mb-2">Elegí tu rubro principal. Después vas a poder agregar otros desde tu perfil.</p>
      <AppSpinner v-if="loadingCats" size="sm" />
      <CategoryPicker
        v-else
        :model-value="modelValue.category_ids[0] ?? ''"
        :categories="categories"
        @update:model-value="selectCategory"
      />
    </div>
    
    <fieldset>
      <label for="accreditation_type" class="text-sm font-medium text-azul-gris">Seleccione el tipo de acreditación <span class="text-terracota ml-0.5">*</span></label>
      <select 
      :value="modelValue.accreditation_type" 
      class="w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero disabled:bg-crema-dark disabled:cursor-not-allowed" 
      name="accreditation_type" 
      id="accreditation_type"
      required
      @change="selectChange('accreditation_type')($event)"
      >
        <option value="empty" selected disabled>Seleccione una opción</option>
        <option value="Matricula">Matricula</option>
        <option value="Certificacion">Certificación</option>
        <option value="Formacion-Profesional">Formación profesional</option>
        <option value="Otro">Otro</option>
      </select>

      <AppInput
      v-if="isAccreditationTypeOther"
      :model-value="modelValue.accreditation_type_other"
      label="Ingrese el tipo de acreditación que corresponda a su oficio"
      name="accreditation_type_other"
      required
      @update:model-value="update('accreditation_type_other', $event)"
      />
    </fieldset>

     <div>
      <p class="text-sm font-medium text-azul-gris mb-2">¿Tu acreditación tiene fecha de expiración?</p>
      <div class="flex gap-2">
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="fieldVisibility.expiration_date
            ? 'bg-azul-acero text-white border-azul-acero'
            : 'bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50'"
          @click="fieldVisibility.expiration_date = true"
        >
          Sí
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="!fieldVisibility.expiration_date
            ? 'bg-azul-acero text-white border-azul-acero'
            : 'bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50'"
          @click="fieldVisibility.expiration_date = false"
        >
          No
        </button>
      </div>

      <div v-if="fieldVisibility.expiration_date">
        <label class="text-sm font-medium text-azul-gris block mb-1.5">Vigencia de la acreditación o certificación</label>
        <div class="container-inputs flex flex-row justify-between items-end">
          <AppInput
          :model-value="modelValue.issuing_date"
          type="date"
          label="Desde..."
          name="issuing_date"
          required
          @update:model-value="update('issuing_date', $event)"
          />
        
          <span class="text-azul-gris/40 text-sm shrink-0 pb-[10]">→</span>
        
          <AppInput
          :model-value="modelValue.expiration_date"
          type="date"
          label="Hasta..."
          name="expiration_date"
          required
          @update:model-value="update('expiration_date', $event)"
          />
        </div>
      </div>
      
    </div>

    <fieldset>
      <label for="issuing_institution" class="text-sm font-medium text-azul-gris">Organismo emisor de la acreditación <span class="text-terracota ml-0.5">*</span></label>
      <select 
      :value="modelValue.issuing_institution"
      class="w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero disabled:bg-crema-dark disabled:cursor-not-allowed" 
      name="issuing_institution" 
      id="issuing_institution"
      @change="selectChange('issuing_institution')($event)"
      >
        <option value="empty" disabled>Seleccione una opción</option>
        <option value="COPIME">COPIME</option>
        <option value="IERIC">IERIC</option>
        <option value="MetroGAS">MetroGAS</option>
        <option value="Otro">Otro</option>
      </select>

      <AppInput
      v-if="isIssuingInstitutionOther"
      :model-value="modelValue.issuing_institution_other"
      label="Ingrese el nombre de la instituación emisora de su acreditación"
      name="issuing_institution_other"
      required
      @update:model-value="update('issuing_institution_other', $event)"
      />
    </fieldset>

    <AppInput
      :model-value="modelValue.professional_title"
      label="Título de la acreditación"
      placeholder="Ej: Electricista matriculado"
      name="professional_title"
      required
      @update:model-value="update('professional_title', $event)"
    />

    <div>
      <p class="text-sm font-medium text-azul-gris mb-2">¿Contás con número de matrícula o certificado?</p>
      <div class="flex gap-2">
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="fieldVisibility.registration_number
            ? 'bg-azul-acero text-white border-azul-acero'
            : 'bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50'"
          @click="fieldVisibility.registration_number = true"
        >
          Sí
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="!fieldVisibility.registration_number
            ? 'bg-azul-acero text-white border-azul-acero'
            : 'bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50'"
          @click="fieldVisibility.registration_number = false"
        >
          No
        </button>
      </div>
      <AppInput
        v-if="fieldVisibility.registration_number"
        :model-value="modelValue.registration_number"
        label="Numero de matricula/certificación/otro (opcional)"
        placeholder="Ej: #123456"
        name="registration_number"
        class="mt-2"
        @update:model-value="update('registration_number', $event)"
      />
    </div>

    <div>
      <p class="text-sm font-medium text-azul-gris mb-2">¿Tu oficio contiene algún nivel o categoría? (Ej: Electricista categoría 2)</p>
      <div class="flex gap-2">
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="fieldVisibility.professional_category_number
            ? 'bg-azul-acero text-white border-azul-acero'
            : 'bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50'"
          @click="fieldVisibility.professional_category_number = true"
        >
          Sí
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="!fieldVisibility.professional_category_number
            ? 'bg-azul-acero text-white border-azul-acero'
            : 'bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50'"
          @click="fieldVisibility.professional_category_number = false"
        >
          No
        </button>
      </div>
      <AppInput
        v-if="fieldVisibility.professional_category_number"
        :model-value="modelValue.professional_category_number"
        label="Ingrese su categoría profesional (opcional)"
        placeholder="Ej: Categoría 2"
        name="professional_category"
        class="mt-2"
        @update:model-value="update('professional_category_number', $event)"
      />
    </div>

    <div>
      <p class="text-sm font-medium text-azul-gris mb-2">¿Aparecés en algún listado oficial de registro profesional? (Ej: Listado de gasistas matriculados de MetroGAS)</p>
      <div class="flex gap-2">
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="fieldVisibility.verification_link
            ? 'bg-azul-acero text-white border-azul-acero'
            : 'bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50'"
          @click="fieldVisibility.verification_link = true"
        >
          Sí
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="!fieldVisibility.verification_link
            ? 'bg-azul-acero text-white border-azul-acero'
            : 'bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50'"
          @click="fieldVisibility.verification_link = false"
        >
          No
        </button>
      </div>
      <AppInput
        v-if="fieldVisibility.verification_link"
        :model-value="modelValue.verification_link"
        label="Link de verificación oficial (opcional)"
        placeholder="Ej: https://www.metrogas.com.ar/colaboradores/listado-de-gasistas-con-matricula/"
        name="verification_link"
        class="mt-2"
        @update:model-value="update('verification_link', $event)"
      />
    </div>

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
          class="absolute top-2 right-2 w-7 h-7 rounded-button bg-dark/70 text-white flex items-center justify-center"
          @click="removeLicense"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
        </button>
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
