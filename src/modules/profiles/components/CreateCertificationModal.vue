<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import type { ServiceCategory, Certifications } from '@/types/database'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'

const props = defineProps<{
  modelValue: boolean
  categories: ServiceCategory[]
  // Acreditación rechazada que se va a reemplazar. Si viene null, es un alta normal.
  replacing?: Certifications | null
  // Aviso opcional arriba del formulario (ej: límite del plan gratuito)
  hint?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'created'): void
}>()

const auth = useAuthStore()
const saving = ref(false)
const errorMsg = ref('')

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
    description: (cert as { description?: string | null }).description ?? '',
  }

  // Los campos opcionales con datos se muestran abiertos
  fieldVisibility.expiration_date = !!(cert.issuing_date || cert.expiration_date)
  fieldVisibility.registration_number = !!cert.registration_number
  fieldVisibility.professional_category_number = !!cert.professional_category_number
  fieldVisibility.verification_link = !!cert.verification_link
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
  // En modo reemplazo el rubro no se toca: la acreditación se queda en el mismo rubro
  if (!isReplacing.value && !form.value.category_id) {
    errorMsg.value = 'Seleccioná un rubro.'
    return
  }
  if (!form.value.accreditation_type) {
    errorMsg.value = 'Seleccioná el tipo de acreditación.'
    return
  }
  if (!form.value.issuing_institution) {
    errorMsg.value = 'Seleccioná el organismo emisor.'
    return
  }
  if (!form.value.professional_title) {
    errorMsg.value = 'Ingresá el título de la acreditación.'
    return
  }

  saving.value = true
  try {
    let licenseUrl: string | null = null
    if (licenseFile.value) {
      licenseUrl = await uploadLicenseFile()
    }

    const fields = {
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
    }

    const { error } = await supabase.from('certifications').insert({
      professional_id: auth.user.id,
      category_id: props.replacing?.category_id ?? form.value.category_id,
      ...fields,
      license_url: licenseUrl ?? (props.replacing ? props.replacing.license_url : null),
      is_active: true,
      is_checked: false,
    })

    if (error) throw new Error(error.message)

    if (props.replacing) {
      const { data: deletedCertification, error: deleteError } = await supabase
        .from('certifications')
        .delete()
        .eq('id', props.replacing.id)
        .eq('professional_id', auth.user.id)
        .select('id')

      if (deleteError) {
        throw new Error(
          `La nueva acreditación se envió, pero no se pudo eliminar la rechazada: ${deleteError.message}`
        )
      }
      if (!deletedCertification?.length) {
        throw new Error(
          'La nueva acreditación se envió, pero no se pudo confirmar la eliminación de la rechazada. Actualizá la página y revisá tus acreditaciones.'
        )
      }
    } else {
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
    }

    emit('created')
    close()
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Ocurrió un error al guardar la certificación.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      @click.self="close"
    >
      <div class="bg-white w-100 sm:max-w-md sm:rounded-xl rounded-t-2xl max-h-[90vh] overflow-y-auto p-5">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-bold text-dark">
            {{ isReplacing ? 'Volver a subir acreditación' : 'Agregar certificación' }}
          </h3>
          <button type="button" class="text-azul-gris/60 hover:text-azul-gris text-xl leading-none" @click="close">
            ×
          </button>
        </div>

        <p
          v-if="isReplacing"
          class="text-xs text-azul-medio bg-crema/60 rounded-md p-2 mb-3"
        >
          Cargamos los datos de la acreditación rechazada para que los corrijas.
          Al enviarla, se crea una nueva solicitud de revisión y se conserva el
          registro rechazado.
        </p>

        <p v-else-if="hint" class="text-xs text-azul-medio bg-crema/60 rounded-md p-2 mb-3">
          {{ hint }}
        </p>

        <p v-if="errorMsg" class="text-xs text-red-600 bg-red-50 rounded-md p-2 mb-3">
          {{ errorMsg }}
        </p>

        <form @submit.prevent="submit" class="flex flex-col gap-4">
          <div>
            <label class="text-sm font-medium text-azul-gris block mb-1">
              Rubro <span class="text-terracota ml-0.5">*</span>
            </label>
            <select
              v-model="form.category_id"
              class="w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero disabled:bg-crema-dark disabled:cursor-not-allowed"
              :disabled="isReplacing"
              required
            >
              <option value="" disabled selected>Seleccione una opción</option>
              <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                {{ cat.name }}
              </option>
            </select>
          </div>

          <fieldset>
            <label for="accreditation_type" class="text-sm font-medium text-azul-gris">
              Seleccione el tipo de acreditación <span class="text-terracota ml-0.5">*</span>
            </label>
            <select
              v-model="form.accreditation_type"
              class="w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero disabled:bg-crema-dark disabled:cursor-not-allowed"
              name="accreditation_type"
              id="accreditation_type"
              required
            >
              <option value="" selected disabled>Seleccione una opción</option>
              <option value="Matricula">Matricula</option>
              <option value="Certificacion">Certificación</option>
              <option value="Formacion-Profesional">Formación profesional</option>
              <option value="Otro">Otro</option>
            </select>

            <AppInput
              v-if="isAccreditationTypeOther"
              v-model="form.accreditation_type_other"
              label="Ingrese el tipo de acreditación que corresponda a su oficio"
              name="accreditation_type_other"
              required
              class="mt-2"
            />
          </fieldset>

          <div>
            <p class="text-sm font-medium text-azul-gris mb-2">¿Tu acreditación tiene fecha de expiración?</p>
            <div class="flex gap-2">
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-sm font-medium border transition-colors"
                :class="fieldVisibility.expiration_date
                  ? 'bg-azul-acero text-white border-azul-acero'
                  : 'bg-white text-azul-gris border-azul-gris/25 hover:border-azul-gris/40'"
                @click="fieldVisibility.expiration_date = true"
              >
                Sí
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-sm font-medium border transition-colors"
                :class="!fieldVisibility.expiration_date
                  ? 'bg-azul-acero text-white border-azul-acero'
                  : 'bg-white text-azul-gris border-azul-gris/25 hover:border-azul-gris/40'"
                @click="fieldVisibility.expiration_date = false"
              >
                No
              </button>
            </div>  

            <div v-if="fieldVisibility.expiration_date" class="mt-2">
              <label class="text-sm font-medium text-azul-gris block mb-1.5">Vigencia de la acreditación o certificación</label>
              <div class="flex flex-row justify-between items-end gap-2">
                <AppInput
                  v-model="form.issuing_date"
                  type="date"
                  label="Desde..."
                  name="issuing_date"
                  required
                />
                <span class="text-azul-gris/40 text-sm shrink-0 pb-[10px]">→</span>
                <AppInput
                  v-model="form.expiration_date"
                  type="date"
                  label="Hasta..."
                  name="expiration_date"
                  required
                />
              </div>
            </div>
          </div>

          <fieldset>
            <label for="issuing_institution" class="text-sm font-medium text-azul-gris">
              Organismo emisor de la acreditación <span class="text-terracota ml-0.5">*</span>
            </label>
            <select
              v-model="form.issuing_institution"
              class="w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 transition focus:outline-none focus:ring-2 focus:ring-azul-acero disabled:bg-crema-dark disabled:cursor-not-allowed"
              name="issuing_institution"
              id="issuing_institution"
              required
            >
              <option value="" disabled selected>Seleccione una opción</option>
              <option value="COPIME">COPIME</option>
              <option value="IERIC">IERIC</option>
              <option value="MetroGAS">MetroGAS</option>
              <option value="Otro">Otro</option>
            </select>

            <AppInput
              v-if="isIssuingInstitutionOther"
              v-model="form.issuing_institution_other"
              label="Ingrese el nombre de la instituación emisora de su acreditación"
              name="issuing_institution_other"
              required
              class="mt-2"
            />
          </fieldset>

          <AppInput
            v-model="form.professional_title"
            label="Título de la acreditación"
            placeholder="Ej: Electricista matriculado"
            name="professional_title"
            required
          />

          <div>
            <p class="text-sm font-medium text-azul-gris mb-2">¿Contás con número de matrícula o certificado?</p>
            <div class="flex gap-2">
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-sm font-medium border transition-colors"
                :class="fieldVisibility.registration_number
                  ? 'bg-azul-acero text-white border-azul-acero'
                  : 'bg-white text-azul-gris border-azul-gris/25 hover:border-azul-gris/40'"
                @click="fieldVisibility.registration_number = true"
              >
                Sí
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-sm font-medium border transition-colors"
                :class="!fieldVisibility.registration_number
                  ? 'bg-azul-acero text-white border-azul-acero'
                  : 'bg-white text-azul-gris border-azul-gris/25 hover:border-azul-gris/40'"
                @click="fieldVisibility.registration_number = false"
              >
                No
              </button>
            </div>
            <AppInput
              v-if="fieldVisibility.registration_number"
              v-model="form.registration_number"
              label="Numero de matricula/certificación/otro (opcional)"
              placeholder="Ej: #123456"
              name="registration_number"
              class="mt-2"
            />
          </div>

          <div>
            <p class="text-sm font-medium text-azul-gris mb-2">¿Tu oficio contiene algún nivel o categoría? (Ej: Electricista categoría 2)</p>
            <div class="flex gap-2">
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-sm font-medium border transition-colors"
                :class="fieldVisibility.professional_category_number
                  ? 'bg-azul-acero text-white border-azul-acero'
                  : 'bg-white text-azul-gris border-azul-gris/25 hover:border-azul-gris/40'"
                @click="fieldVisibility.professional_category_number = true"
              >
                Sí
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-sm font-medium border transition-colors"
                :class="!fieldVisibility.professional_category_number
                  ? 'bg-azul-acero text-white border-azul-acero'
                  : 'bg-white text-azul-gris border-azul-gris/25 hover:border-azul-gris/40'"
                @click="fieldVisibility.professional_category_number = false"
              >
                No
              </button>
            </div>
            <AppInput
              v-if="fieldVisibility.professional_category_number"
              v-model="form.professional_category_number"
              label="Ingrese su categoría profesional (opcional)"
              placeholder="Ej: Categoría 2"
              name="professional_category"
              class="mt-2"
            />
          </div>

          <div>
            <p class="text-sm font-medium text-azul-gris mb-2">¿Aparecés en algún listado oficial de registro profesional? (Ej: Listado de gasistas matriculados de MetroGAS)</p>
            <div class="flex gap-2">
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-sm font-medium border transition-colors"
                :class="fieldVisibility.verification_link
                  ? 'bg-azul-acero text-white border-azul-acero'
                  : 'bg-white text-azul-gris border-azul-gris/25 hover:border-azul-gris/40'"
                @click="fieldVisibility.verification_link = true"
              >
                Sí
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-sm font-medium border transition-colors"
                :class="!fieldVisibility.verification_link
                  ? 'bg-azul-acero text-white border-azul-acero'
                  : 'bg-white text-azul-gris border-azul-gris/25 hover:border-azul-gris/40'"
                @click="fieldVisibility.verification_link = false"
              >
                No
              </button>
            </div>
            <AppInput
              v-if="fieldVisibility.verification_link"
              v-model="form.verification_link"
              label="Link de verificación oficial (opcional)"
              placeholder="Ej: https://www.metrogas.com.ar/colaboradores/listado-de-gasistas-con-matricula/"
              name="verification_link"
              class="mt-2"
            />
          </div>

          <div>
            <label class="text-sm font-medium text-azul-medio block mb-1.5">
              Certificado de matrícula <span class="text-xs font-normal text-azul-medio/60">(opcional)</span>
            </label>
            <input ref="licenseInput" type="file" accept="application/pdf,image/*" class="hidden" @change="onLicense" />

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
                <p class="text-xs text-azul-medio">Foto, imagen o PDF de tu matrícula</p>
              </div>
            </div>

            <div v-else class="flex items-center justify-between gap-3 border border-azul-medio/25 rounded-xl p-3">
              <p class="text-sm text-dark truncate">{{ licenseFile?.name }}</p>
              <button type="button" class="text-xs font-semibold text-terracota shrink-0" @click="removeLicense">
                Quitar
              </button>
            </div>

            <p v-if="isReplacing" class="mt-1.5 text-[11px] text-azul-medio/70">
              Si no adjuntás un archivo nuevo, se conserva el certificado anterior.
            </p>
          </div>

          <div>
            <label class="text-sm font-medium text-azul-medio block mb-1">
              Descripción <span class="text-xs font-normal">(opcional)</span>
            </label>
            <textarea
              v-model="form.description"
              rows="3"
              placeholder="Contá tu experiencia, especialidades, etc."
              class="w-full rounded-md border border-azul-medio/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-medio/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
            />
          </div>

          <AppButton :loading="saving" type="submit" full>
            {{ isReplacing ? 'Enviar para nueva revisión' : 'Guardar certificación' }}
          </AppButton>
        </form>
      </div>
    </div>
  </Teleport>
</template>