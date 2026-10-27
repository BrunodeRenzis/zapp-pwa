<script setup lang="ts">
import { ref, reactive, computed, watch, nextTick } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { ServiceCategory, Certifications } from '@/types/database'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { validateCertification } from '@/modules/profiles/utils/certifications'

const props = defineProps<{
  modelValue: boolean
  categories: ServiceCategory[]
  // Aclaración debajo del rubro (p. ej., qué rubros permite el plan)
  hint?: string
  // Acreditación rechazada que se va a reemplazar. Sin esto, es un alta normal.
  replacing?: Certifications | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'created'): void
}>()

const auth = useAuthStore()
const saving = ref(false)
const errorMsg = ref('')

// Reemplazo: se precarga la rechazada, el rubro queda fijo y, al enviarla, la
// nueva queda en revisión y la rechazada se borra
const isReplacing = computed(() => !!props.replacing)

const form = ref({
  category_id: '',
  accreditation_type: '',
  accreditation_type_other: '',
  issuing_institution: '',
  issuing_institution_other: '',
  professional_title: '',
  registration_number: '',
  professional_category_number: '',
  issuing_date: '',
  expiration_date: '',
  verification_link: '',
  description: '',
})

const licenseFile = ref<File | null>(null)
const licensePreview = ref<string | null>(null)
const licenseInput = ref<HTMLInputElement | null>(null)

const fieldVisibility = reactive({
  expiration_date: false,
  registration_number: false,
  professional_category_number: false,
  verification_link: false,
})

// Validación (la misma que en el registro): los errores aparecen al tocar
// "Guardar" y después se actualizan solos mientras corrige
const showErrors = ref(false)
const errors = computed<Record<string, string | undefined>>(() => {
  if (!showErrors.value) return {}
  return {
    ...(form.value.category_id || isReplacing.value ? {} : { category_id: 'Elegí el rubro.' }),
    ...validateCertification(form.value, {
      hasExpiration: fieldVisibility.expiration_date,
      hasVerificationLink: fieldVisibility.verification_link
    })
  }
})

const SELECT_BASE = 'w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark transition focus:outline-none focus:ring-2 disabled:bg-crema-dark disabled:cursor-not-allowed'
function selectClass(field: string) {
  return [SELECT_BASE, errors.value[field] ? 'border-red-400 focus:ring-red-400' : 'border-azul-gris/25 hover:border-azul-gris/40 focus:ring-azul-acero']
}

const isAccreditationTypeOther = computed(() => form.value.accreditation_type === 'Otro')
const isIssuingInstitutionOther = computed(() => form.value.issuing_institution === 'Otro')

// Al tocar "No", limpiamos el/los campo(s) asociados para no arrastrar data vieja al guardar.
watch(() => fieldVisibility.expiration_date, (visible) => {
  if (!visible) {
    form.value.issuing_date = ''
    form.value.expiration_date = ''
  }
})
watch(() => fieldVisibility.registration_number, (visible) => {
  if (!visible) form.value.registration_number = ''
})
watch(() => fieldVisibility.professional_category_number, (visible) => {
  if (!visible) form.value.professional_category_number = ''
})
watch(() => fieldVisibility.verification_link, (visible) => {
  if (!visible) form.value.verification_link = ''
})

// Al abrir en modo reemplazo, se cargan los datos de la acreditación rechazada
watch(() => props.modelValue, (open) => {
  if (open && props.replacing) prefillFromCertification(props.replacing)
})

function prefillFromCertification(cert: Certifications) {
  // Primero se abren las preguntas con datos (al cerrarse, borran sus campos)
  fieldVisibility.expiration_date = !!(cert.issuing_date || cert.expiration_date)
  fieldVisibility.registration_number = !!cert.registration_number
  fieldVisibility.professional_category_number = !!cert.professional_category_number
  fieldVisibility.verification_link = !!cert.verification_link
  form.value = {
    category_id: cert.category_id ?? '',
    accreditation_type: cert.accreditation_type ?? '',
    accreditation_type_other: cert.accreditation_type_other ?? '',
    issuing_institution: cert.issuing_institution ?? '',
    issuing_institution_other: cert.issuing_institution_other ?? '',
    professional_title: cert.professional_title ?? '',
    registration_number: cert.registration_number ?? '',
    professional_category_number: cert.professional_category_number ?? '',
    issuing_date: cert.issuing_date ?? '',
    expiration_date: cert.expiration_date ?? '',
    verification_link: cert.verification_link ?? '',
    description: cert.description ?? '',
  }
}

function close() {
  emit('update:modelValue', false)
  resetForm()
}

function resetForm() {
  form.value = {
    category_id: '',
    accreditation_type: '',
    accreditation_type_other: '',
    issuing_institution: '',
    issuing_institution_other: '',
    professional_title: '',
    registration_number: '',
    professional_category_number: '',
    issuing_date: '',
    expiration_date: '',
    verification_link: '',
    description: '',
  }
  fieldVisibility.expiration_date = false
  fieldVisibility.registration_number = false
  fieldVisibility.professional_category_number = false
  fieldVisibility.verification_link = false
  if (licensePreview.value) URL.revokeObjectURL(licensePreview.value)
  licensePreview.value = null
  licenseFile.value = null
  errorMsg.value = ''
  showErrors.value = false
}

function pickLicense() {
  licenseInput.value?.click()
}

function onLicense(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0] ?? null
  if (licensePreview.value) URL.revokeObjectURL(licensePreview.value)
  licensePreview.value = file ? URL.createObjectURL(file) : null
  licenseFile.value = file
}

function removeLicense() {
  if (licensePreview.value) URL.revokeObjectURL(licensePreview.value)
  licensePreview.value = null
  if (licenseInput.value) licenseInput.value.value = ''
  licenseFile.value = null
}

async function uploadLicenseFile(): Promise<string | null> {
  if (!licenseFile.value || !auth.user?.id) return null

  const fileExt = licenseFile.value.name.split('.').pop()
  const filePath = `${auth.user.id}/${Date.now()}.${fileExt}`

  const { error: uploadError } = await supabase.storage
    .from('licenses')
    .upload(filePath, licenseFile.value)

  if (uploadError) {
    throw new Error(`No se pudo subir el archivo: ${uploadError.message}`)
  }

  const { data } = supabase.storage
    .from('licenses')
    .getPublicUrl(filePath)

  return data.publicUrl
}

async function submit() {
  errorMsg.value = ''

  if (!auth.user?.id) return
  showErrors.value = true
  if (Object.keys(errors.value).length) {
    await nextTick()
    document.querySelector('[data-cert-error]')?.closest('[data-field]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return
  }

  saving.value = true
  try {
    let licenseUrl: string | null = null
    if (licenseFile.value) {
      licenseUrl = await uploadLicenseFile()
    }

    const { error } = await supabase.from('certifications').insert({
      professional_id: auth.user.id,
      // Al reemplazar, la acreditación se queda en el mismo rubro
      category_id: props.replacing?.category_id ?? form.value.category_id,
      accreditation_type: form.value.accreditation_type,
      accreditation_type_other: isAccreditationTypeOther.value
        ? form.value.accreditation_type_other || null
        : null,
      issuing_institution: form.value.issuing_institution,
      issuing_institution_other: isIssuingInstitutionOther.value
        ? form.value.issuing_institution_other || null
        : null,
      professional_title: form.value.professional_title,
      registration_number: form.value.registration_number || null,
      professional_category_number: form.value.professional_category_number || null,
      issuing_date: form.value.issuing_date || null,
      expiration_date: form.value.expiration_date || null,
      verification_link: form.value.verification_link || null,
      description: form.value.description || null,
      // Si al reemplazar no sube otro archivo, se mantiene el que ya tenía
      license_url: licenseUrl ?? props.replacing?.license_url ?? null,
      is_active: true,
      is_checked: false,
    })

    if (error) throw new Error(error.message)

    if (props.replacing) {
      // La rechazada se borra (policy de 10_certificaciones_reemplazo.sql)
      const { data: deleted, error: deleteError } = await supabase
        .from('certifications')
        .delete()
        .eq('id', props.replacing.id)
        .eq('professional_id', auth.user.id)
        .select('id')
      if (deleteError || !deleted?.length) {
        throw new Error('La nueva acreditación se envió, pero no pudimos quitar la rechazada. Actualizá la página y revisá tus acreditaciones.')
      }
      emit('created')
      close()
      return
    }

    // Asegurar que el rubro de esta certificación esté entre los rubros que ofrece el profesional.
    // Si ya lo tenía cargado, no hacemos nada (evitamos duplicados).
    const { data: existingService } = await supabase
      .from('professional_services')
      .select('category_id')
      .eq('professional_id', auth.user.id)
      .eq('category_id', form.value.category_id)
      .maybeSingle()

    if (!existingService) {
      const { error: serviceError } = await supabase
        .from('professional_services')
        .insert({ professional_id: auth.user.id, category_id: form.value.category_id })
      if (serviceError) throw new Error(serviceError.message)
    }

    emit('created')
    close()
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'No pudimos guardar la acreditación. Probá de nuevo.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm sm:p-4"
      @click.self="close"
    >
      <div class="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto px-5 pt-5 pb-8">
        <div class="w-10 h-1 bg-azul-medio/25 rounded-full mx-auto mb-4" aria-hidden="true" />
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-bold text-dark">{{ isReplacing ? 'Volver a subir acreditación' : 'Agregar acreditación' }}</h3>
          <button
            type="button"
            class="w-8 h-8 -mr-1.5 rounded-button flex items-center justify-center text-terracota hover:bg-terracota/10"
            aria-label="Cerrar"
            @click="close"
          >
            <AppIcon name="x" :size="20" />
          </button>
        </div>

        <p v-if="isReplacing" class="text-xs text-azul-medio-dark bg-azul-acero/10 rounded-lg p-2.5 mb-3 leading-snug">
          Cargamos los datos de la acreditación rechazada para que los corrijas. Al enviarla,
          reemplaza a la rechazada y vuelve a quedar en revisión.
        </p>

        <p v-if="errorMsg" class="text-xs text-red-700 bg-red-50 rounded-lg p-2.5 mb-3">
          {{ errorMsg }}
        </p>

        <form novalidate class="flex flex-col gap-4" @submit.prevent="submit">
          <div data-field>
            <label for="cert_category" class="text-sm font-medium text-azul-gris block mb-1">
              Rubro <span class="text-terracota ml-0.5">*</span>
            </label>
            <select
              id="cert_category"
              v-model="form.category_id"
              :class="selectClass('category_id')"
              :aria-invalid="errors.category_id ? true : undefined"
              :disabled="isReplacing"
            >
              <option value="" disabled>Seleccioná una opción</option>
              <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                {{ cat.name }}
              </option>
            </select>
            <p v-if="errors.category_id" data-cert-error class="text-xs text-red-500 mt-1">{{ errors.category_id }}</p>
            <p v-if="hint && !isReplacing" class="text-xs text-azul-medio mt-1.5">{{ hint }}</p>
          </div>

          <div data-field>
            <label for="accreditation_type" class="text-sm font-medium text-azul-gris block mb-1">
              Tipo de acreditación <span class="text-terracota ml-0.5">*</span>
            </label>
            <select
              id="accreditation_type"
              v-model="form.accreditation_type"
              :class="selectClass('accreditation_type')"
              name="accreditation_type"
              :aria-invalid="errors.accreditation_type ? true : undefined"
            >
              <option value="" disabled>Seleccioná una opción</option>
              <option value="Matricula">Matrícula</option>
              <option value="Certificacion">Certificación</option>
              <option value="Formacion-Profesional">Formación profesional</option>
              <option value="Otro">Otro</option>
            </select>
            <p v-if="errors.accreditation_type" data-cert-error class="text-xs text-red-500 mt-1">{{ errors.accreditation_type }}</p>

            <AppInput
              v-if="isAccreditationTypeOther"
              v-model="form.accreditation_type_other"
              label="¿Qué tipo de acreditación es?"
              name="accreditation_type_other"
              required
              class="mt-2"
              :error="errors.accreditation_type_other"
              :data-cert-error="errors.accreditation_type_other ? '' : undefined"
            />
          </div>

          <div data-field>
            <p class="text-sm font-medium text-azul-gris mb-2">¿Tu acreditación tiene fecha de vencimiento?</p>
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

            <div v-if="fieldVisibility.expiration_date" class="mt-2">
              <p class="text-sm font-medium text-azul-gris mb-1.5">Vigencia de la acreditación</p>
              <div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
                <AppInput
                  v-model="form.issuing_date"
                  type="date"
                  label="Desde"
                  name="issuing_date"
                  required
                  :error="errors.issuing_date"
                  :data-cert-error="errors.issuing_date ? '' : undefined"
                />
                <span class="text-azul-medio pt-[38px]" aria-hidden="true"><AppIcon name="arrow-right" :size="16" /></span>
                <AppInput
                  v-model="form.expiration_date"
                  type="date"
                  label="Hasta"
                  name="expiration_date"
                  required
                  :error="errors.expiration_date"
                  :data-cert-error="errors.expiration_date ? '' : undefined"
                />
              </div>
            </div>
          </div>

          <div data-field>
            <label for="issuing_institution" class="text-sm font-medium text-azul-gris block mb-1">
              Organismo emisor <span class="text-terracota ml-0.5">*</span>
            </label>
            <select
              id="issuing_institution"
              v-model="form.issuing_institution"
              :class="selectClass('issuing_institution')"
              name="issuing_institution"
              :aria-invalid="errors.issuing_institution ? true : undefined"
            >
              <option value="" disabled>Seleccioná una opción</option>
              <option value="COPIME">COPIME</option>
              <option value="IERIC">IERIC</option>
              <option value="MetroGAS">MetroGAS</option>
              <option value="Otro">Otro</option>
            </select>
            <p v-if="errors.issuing_institution" data-cert-error class="text-xs text-red-500 mt-1">{{ errors.issuing_institution }}</p>

            <AppInput
              v-if="isIssuingInstitutionOther"
              v-model="form.issuing_institution_other"
              label="Nombre del organismo emisor"
              name="issuing_institution_other"
              required
              class="mt-2"
              :error="errors.issuing_institution_other"
              :data-cert-error="errors.issuing_institution_other ? '' : undefined"
            />
          </div>

          <div data-field>
            <AppInput
              v-model="form.professional_title"
              label="Título de la acreditación"
              placeholder="Ej.: Electricista matriculado"
              name="professional_title"
              required
              :error="errors.professional_title"
              :data-cert-error="errors.professional_title ? '' : undefined"
            />
          </div>

          <div>
            <p class="text-sm font-medium text-azul-gris mb-2">¿Tenés número de matrícula o de certificado?</p>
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
              v-model="form.registration_number"
              label="Número de matrícula o certificado (opcional)"
              placeholder="Ej.: 123456"
              name="registration_number"
              class="mt-2"
            />
          </div>

          <div>
            <p class="text-sm font-medium text-azul-gris mb-2">¿Tu oficio tiene algún nivel o categoría? (Ej.: electricista categoría 2)</p>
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
              v-model="form.professional_category_number"
              label="Categoría profesional (opcional)"
              placeholder="Ej.: Categoría 2"
              name="professional_category"
              class="mt-2"
            />
          </div>

          <div data-field>
            <p class="text-sm font-medium text-azul-gris mb-2">¿Aparecés en algún listado oficial de profesionales? (Ej.: gasistas matriculados de MetroGAS)</p>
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
              v-model="form.verification_link"
              label="Link del listado oficial (opcional)"
              placeholder="https://www.metrogas.com.ar/…"
              name="verification_link"
              class="mt-2"
              :error="errors.verification_link"
              :data-cert-error="errors.verification_link ? '' : undefined"
            />
          </div>

          <div>
            <p class="text-sm font-medium text-azul-gris mb-1.5">
              Archivo de la matrícula <span class="text-xs font-normal text-azul-medio">(opcional)</span>
            </p>
            <input ref="licenseInput" type="file" accept="application/pdf,image/*" class="hidden" @change="onLicense" />

            <button
              v-if="!licensePreview"
              type="button"
              class="w-full text-left border-2 border-dashed border-azul-medio/30 rounded-xl p-4 flex items-center gap-3 active:scale-[0.99] transition-transform"
              @click="pickLicense"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="text-azul-medio shrink-0" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" />
              </svg>
              <span>
                <span class="block text-sm font-medium text-dark">Subí tu matrícula</span>
                <span class="block text-xs text-azul-medio">
                  {{ isReplacing && replacing?.license_url ? 'Si no subís otro, se mantiene el archivo que ya habías cargado' : 'Foto, imagen o PDF donde se lea bien' }}
                </span>
              </span>
            </button>

            <div v-else class="flex items-center justify-between gap-3 border border-azul-medio/25 rounded-xl p-3">
              <p class="text-sm text-dark truncate">{{ licenseFile?.name }}</p>
              <button type="button" class="text-xs font-semibold text-terracota shrink-0" @click="removeLicense">
                Quitar
              </button>
            </div>
          </div>

          <div>
            <label for="cert_description" class="text-sm font-medium text-azul-gris block mb-1">
              Descripción <span class="text-xs font-normal text-azul-medio">(opcional)</span>
            </label>
            <textarea
              id="cert_description"
              v-model="form.description"
              rows="3"
              placeholder="Contá tu experiencia, especialidades, etc."
              class="w-full rounded-md border border-azul-gris/25 hover:border-azul-gris/40 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
            />
          </div>

          <AppButton :loading="saving" type="submit" full>{{ isReplacing ? 'Enviar a revisión' : 'Guardar acreditación' }}</AppButton>
        </form>
      </div>
    </div>
  </Teleport>
</template>