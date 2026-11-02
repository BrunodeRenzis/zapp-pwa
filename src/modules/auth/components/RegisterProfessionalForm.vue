<script setup lang="ts">
import AppIcon from "@/shared/components/AppIcon.vue";
import { ref, onMounted, reactive, computed, watch, nextTick } from "vue";
import * as yup from "yup";
import type { RegisterProfessionalForm } from "@/modules/auth/types";
import type { ServiceCategory } from "@/types/database";
import { supabase } from "@/lib/supabase";
import AppInput from "@/shared/components/AppInput.vue";
import AppSpinner from "@/shared/components/AppSpinner.vue";
import CategoryPicker from "@/shared/components/CategoryPicker.vue";

const props = defineProps<{ modelValue: RegisterProfessionalForm }>();
const emit = defineEmits<{
  "update:modelValue": [v: RegisterProfessionalForm];
}>();

const categories = ref<ServiceCategory[]>([]);
const loadingCats = ref(true);

const fieldVisibility = reactive({
  expiration_date: false,
  registration_number: false,
  professional_category_number: false,
  verification_link: false,
});

const isAccreditationTypeOther = computed(
  () => props.modelValue.accreditation_type === "Otro",
);
const isIssuingInstitutionOther = computed(
  () => props.modelValue.issuing_institution === "Otro",
);

// Al tocar "No", limpiamos el/los campo(s) asociados en el estado del form.
// Así, cuando llegue el momento de mandar a Supabase, ya no queda data vieja "fantasma".
watch(
  () => fieldVisibility.expiration_date,
  (visible) => {
    if (!visible) {
      update("issuing_date", "");
      update("expiration_date", "");
    }
  },
);

watch(
  () => fieldVisibility.registration_number,
  (visible) => {
    if (!visible) update("registration_number", "");
  },
);

watch(
  () => fieldVisibility.professional_category_number,
  (visible) => {
    if (!visible) update("professional_category_number", "");
  },
);

watch(
  () => fieldVisibility.verification_link,
  (visible) => {
    if (!visible) update("verification_link", "");
  },
);

onMounted(async () => {
  const { data } = await supabase
    .from("service_categories")
    .select("*")
    .eq("is_active", true)
    .order("name");
  categories.value = data ?? [];
  loadingCats.value = false;
});

function update(
  field: keyof RegisterProfessionalForm,
  value: string | string[],
) {
  emit("update:modelValue", { ...props.modelValue, [field]: value });
}

function selectChange(field: keyof RegisterProfessionalForm) {
  return (e: Event) => update(field, (e.target as HTMLSelectElement).value);
}

const licensePreview = ref<string | null>(null);
const licenseInput = ref<HTMLInputElement | null>(null);
function pickLicense() {
  licenseInput.value?.click();
}
function onLicense(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0] ?? null;
  if (licensePreview.value) URL.revokeObjectURL(licensePreview.value);
  licensePreview.value = file ? URL.createObjectURL(file) : null;
  emit("update:modelValue", { ...props.modelValue, license_file: file });
}
function removeLicense() {
  if (licensePreview.value) URL.revokeObjectURL(licensePreview.value);
  licensePreview.value = null;
  if (licenseInput.value) licenseInput.value.value = "";
  emit("update:modelValue", { ...props.modelValue, license_file: null });
}

function selectCategory(id: string) {
  update("category_ids", id ? [id] : []);
}

// Validaciones con Yup
const certificationSchema = yup.object({
  category_ids: yup
    .array()
    .of(yup.string().required())
    .min(1, "Por favor, seleccione un rubro.")
    .required("Por favor, seleccione un rubro."),
  accreditation_type: yup
    .string()
    .trim()
    .required("Por favor, seleccione el tipo de acreditación."),
  accreditation_type_other: yup
    .string()
    .optional()
    .matches(
      /^[a-zA-Z0-9 áéíóúÁÉÍÓÚñÑ]*$/,
      "El tipo de acreditación no puede contener caracteres especiales.",
    ),
  issuing_institution: yup
    .string()
    .trim()
    .required("Por favor, seleccione el organismo emisor."),
  issuing_institution_other: yup
    .string()
    .optional()
    .matches(
      /^[a-zA-Z0-9 áéíóúÁÉÍÓÚñÑ]*$/,
      "La institución emisora no puede contener caracteres especiales.",
    ),
  professional_title: yup
    .string()
    .required("Por favor, ingrese el título de la acreditación.")
    .matches(
      /^[a-zA-Z0-9 áéíóúÁÉÍÓÚñÑ]*$/,
      "El título de la acreditación no puede contener caracteres especiales.",
    ),
  registration_number: yup
    .string()
    .trim()
    .optional()
    .matches(
      /^[^a-zA-ZáéíóúÁÉÍÓÚÑñ]*$/,
      "El número de la acreditación no puede contener letras.",
    ),
  professional_category_number: yup
    .string()
    .optional()
    .matches(
      /^[a-zA-Z0-9 áéíóúÁÉÍÓÚñÑ]*$/,
      "La categoría profesional no puede contener caracteres especiales.",
    ),
  issuing_date: yup
    .date()
    .transform((value, originalValue) =>
      originalValue === "" || originalValue === null ? null : value,
    )
    .typeError("Por favor, ingrese una fecha válida.")
    .nullable()
    .optional(),
  expiration_date: yup
    .date()
    .transform((value, originalValue) =>
      originalValue === "" || originalValue === null ? null : value,
    )
    .typeError("Por favor, ingrese una fecha válida.")
    .nullable()
    .optional(),
  verification_link: yup.string().optional(),
  description: yup
    .string()
    .optional()
    .max(800, "La descripción no puede superar los 800 caracteres.")
    .matches(
      /^[a-zA-Z0-9áéíóúüÁÉÍÓÚÜñÑ\s.,;:¿?¡!()"'°%+/-]*$/,
      "La descripción no puede contener caracteres especiales.",
    ),
});

const showErrors = ref(false);

const errors = computed<Record<string, string | undefined>>(() => {
  if (!showErrors.value) return {};

  try {
    certificationSchema.validateSync(props.modelValue, { abortEarly: false });
    return {};
  } catch (err) {
    if (err instanceof yup.ValidationError) {
      const validationErrors: Record<string, string> = {};

      err.inner.forEach((error) => {
        if (error.path && !validationErrors[error.path]) {
          validationErrors[error.path] = error.message;
        }
      });

      return validationErrors;
    }

    return {};
  }
});

/** Lo llama el asistente de registro antes de crear la cuenta. */
async function validate(): Promise<boolean> {
  showErrors.value = true;
  const ok = Object.keys(errors.value).length === 0;
  if (!ok) {
    await nextTick();
    document
      .querySelector("[data-field-error]")
      ?.closest("[data-field]")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  return ok;
}
defineExpose({ validate });

const SELECT_BASE =
  "w-full rounded-md border bg-white px-3 py-2.5 text-sm text-dark transition focus:outline-none focus:ring-2 disabled:bg-crema-dark disabled:cursor-not-allowed";
function selectClass(field: string) {
  return [
    SELECT_BASE,
    errors.value[field]
      ? "border-red-400 focus:ring-red-400"
      : "border-azul-gris/25 hover:border-azul-gris/40 focus:ring-azul-acero",
  ];
}
const TOGGLE_ON = "bg-azul-acero text-white border-azul-acero";
const TOGGLE_OFF =
  "bg-white text-azul-medio border-azul-medio/25 hover:border-azul-medio/50";
</script>

<template>
  <div class="flex flex-col gap-4">
    <h2 class="text-xl font-bold text-dark text-center">
      Tu perfil profesional
    </h2>

    <div data-field>
      <label class="text-sm font-medium text-azul-gris block mb-1">
        Rubro principal <span class="text-terracota ml-0.5">*</span>
      </label>
      <p class="text-xs text-azul-medio mb-2">
        Elegí tu rubro principal. Con Premium vas a poder sumar hasta 10 rubros.
      </p>
      <AppSpinner v-if="loadingCats" size="sm" />
      <CategoryPicker
        v-else
        :model-value="modelValue.category_ids[0] ?? ''"
        :categories="categories"
        placeholder="Elegí tu rubro"
        label="Rubro principal"
        :invalid="!!errors.category_ids"
        @update:model-value="selectCategory"
      />
      <p
        v-if="errors.category_ids"
        data-field-error
        class="text-xs text-red-500 mt-1"
      >
        {{ errors.category_ids }}
      </p>
    </div>

    <div data-field class="flex flex-col gap-2">
      <div class="flex flex-col gap-1">
        <label
          for="accreditation_type"
          class="text-sm font-medium text-azul-gris"
        >
          Tipo de acreditación <span class="text-terracota ml-0.5">*</span>
        </label>
        <select
          id="accreditation_type"
          :value="modelValue.accreditation_type"
          :class="selectClass('accreditation_type')"
          name="accreditation_type"
          :aria-invalid="errors.accreditation_type ? true : undefined"
          @change="selectChange('accreditation_type')($event)"
        >
          <option value="" disabled>Seleccioná una opción</option>
          <option value="Matricula">Matrícula</option>
          <option value="Certificacion">Certificación</option>
          <option value="Formacion-Profesional">Formación profesional</option>
          <option value="Otro">Otro</option>
        </select>
        <p
          v-if="errors.accreditation_type"
          data-field-error
          class="text-xs text-red-500"
        >
          {{ errors.accreditation_type }}
        </p>
      </div>

      <AppInput
        v-if="isAccreditationTypeOther"
        :model-value="modelValue.accreditation_type_other"
        label="¿Qué tipo de acreditación es?"
        name="accreditation_type_other"
        required
        :error="errors.accreditation_type_other"
        :data-field-error="errors.accreditation_type_other ? '' : undefined"
        @update:model-value="update('accreditation_type_other', $event)"
      />
    </div>

    <div data-field>
      <p class="text-sm font-medium text-azul-gris mb-2">
        ¿Tu acreditación tiene fecha de vencimiento?
      </p>
      <div class="flex gap-2">
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="fieldVisibility.expiration_date ? TOGGLE_ON : TOGGLE_OFF"
          :aria-pressed="fieldVisibility.expiration_date"
          @click="fieldVisibility.expiration_date = true"
        >
          Sí
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="!fieldVisibility.expiration_date ? TOGGLE_ON : TOGGLE_OFF"
          :aria-pressed="!fieldVisibility.expiration_date"
          @click="fieldVisibility.expiration_date = false"
        >
          No
        </button>
      </div>

      <div v-if="fieldVisibility.expiration_date" class="mt-2">
        <p class="text-sm font-medium text-azul-gris mb-1.5">
          Vigencia de la acreditación
        </p>
        <div
          class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2"
        >
          <AppInput
            :model-value="modelValue.issuing_date"
            type="date"
            label="Desde"
            name="issuing_date"
            required
            :error="errors.issuing_date"
            :data-field-error="errors.issuing_date ? '' : undefined"
            @update:model-value="update('issuing_date', $event)"
          />
          <span class="text-azul-medio pt-[38px]" aria-hidden="true"
            ><AppIcon name="arrow-right" :size="16"
          /></span>
          <AppInput
            :model-value="modelValue.expiration_date"
            type="date"
            label="Hasta"
            name="expiration_date"
            required
            :error="errors.expiration_date"
            :data-field-error="errors.expiration_date ? '' : undefined"
            @update:model-value="update('expiration_date', $event)"
          />
        </div>
      </div>
    </div>

    <div data-field class="flex flex-col gap-2">
      <div class="flex flex-col gap-1">
        <label
          for="issuing_institution"
          class="text-sm font-medium text-azul-gris"
        >
          Organismo emisor <span class="text-terracota ml-0.5">*</span>
        </label>
        <select
          id="issuing_institution"
          :value="modelValue.issuing_institution"
          :class="selectClass('issuing_institution')"
          name="issuing_institution"
          :aria-invalid="errors.issuing_institution ? true : undefined"
          @change="selectChange('issuing_institution')($event)"
        >
          <option value="" disabled>Seleccioná una opción</option>
          <option value="COPIME">COPIME</option>
          <option value="IERIC">IERIC</option>
          <option value="MetroGAS">MetroGAS</option>
          <option value="Otro">Otro</option>
        </select>
        <p
          v-if="errors.issuing_institution"
          data-field-error
          class="text-xs text-red-500"
        >
          {{ errors.issuing_institution }}
        </p>
      </div>

      <AppInput
        v-if="isIssuingInstitutionOther"
        :model-value="modelValue.issuing_institution_other"
        label="Nombre del organismo emisor"
        name="issuing_institution_other"
        required
        :error="errors.issuing_institution_other"
        :data-field-error="errors.issuing_institution_other ? '' : undefined"
        @update:model-value="update('issuing_institution_other', $event)"
      />
    </div>

    <div data-field>
      <AppInput
        :model-value="modelValue.professional_title"
        label="Título de la acreditación"
        placeholder="Ej.: Electricista matriculado"
        name="professional_title"
        required
        :error="errors.professional_title"
        :data-field-error="errors.professional_title ? '' : undefined"
        @update:model-value="update('professional_title', $event)"
      />
    </div>

    <div>
      <p class="text-sm font-medium text-azul-gris mb-2">
        ¿Tenés número de matrícula o de certificado?
      </p>
      <div class="flex gap-2">
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="fieldVisibility.registration_number ? TOGGLE_ON : TOGGLE_OFF"
          :aria-pressed="fieldVisibility.registration_number"
          @click="fieldVisibility.registration_number = true"
        >
          Sí
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="!fieldVisibility.registration_number ? TOGGLE_ON : TOGGLE_OFF"
          :aria-pressed="!fieldVisibility.registration_number"
          @click="fieldVisibility.registration_number = false"
        >
          No
        </button>
      </div>
      <AppInput
        v-if="fieldVisibility.registration_number"
        :model-value="modelValue.registration_number"
        label="Número de matrícula o certificado (opcional)"
        placeholder="Ej.: 123456"
        name="registration_number"
        class="mt-2"
        :error="errors.registration_number"
        :data-field-error="errors.registration_number ? '' : undefined"
        @update:model-value="update('registration_number', $event)"
      />
    </div>

    <div>
      <p class="text-sm font-medium text-azul-gris mb-2">
        ¿Tu oficio tiene algún nivel o categoría? (Ej.: electricista categoría
        2)
      </p>
      <div class="flex gap-2">
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="
            fieldVisibility.professional_category_number
              ? TOGGLE_ON
              : TOGGLE_OFF
          "
          :aria-pressed="fieldVisibility.professional_category_number"
          @click="fieldVisibility.professional_category_number = true"
        >
          Sí
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="
            !fieldVisibility.professional_category_number
              ? TOGGLE_ON
              : TOGGLE_OFF
          "
          :aria-pressed="!fieldVisibility.professional_category_number"
          @click="fieldVisibility.professional_category_number = false"
        >
          No
        </button>
      </div>
      <AppInput
        v-if="fieldVisibility.professional_category_number"
        :model-value="modelValue.professional_category_number"
        label="Categoría profesional (opcional)"
        placeholder="Ej.: Categoría 2"
        name="professional_category"
        class="mt-2"
        :error="errors.professional_category_number"
        :data-field-error="errors.professional_category_number ? '' : undefined"
        @update:model-value="update('professional_category_number', $event)"
      />
    </div>

    <div data-field>
      <p class="text-sm font-medium text-azul-gris mb-2">
        ¿Aparecés en algún listado oficial de profesionales? (Ej.: gasistas
        matriculados de MetroGAS)
      </p>
      <div class="flex gap-2">
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="fieldVisibility.verification_link ? TOGGLE_ON : TOGGLE_OFF"
          :aria-pressed="fieldVisibility.verification_link"
          @click="fieldVisibility.verification_link = true"
        >
          Sí
        </button>
        <button
          type="button"
          class="px-4 py-1.5 rounded-button text-sm font-medium border transition-colors"
          :class="!fieldVisibility.verification_link ? TOGGLE_ON : TOGGLE_OFF"
          :aria-pressed="!fieldVisibility.verification_link"
          @click="fieldVisibility.verification_link = false"
        >
          No
        </button>
      </div>
      <AppInput
        v-if="fieldVisibility.verification_link"
        :model-value="modelValue.verification_link"
        label="Link del listado oficial (opcional)"
        placeholder="https://www.metrogas.com.ar/…"
        name="verification_link"
        class="mt-2"
        :error="errors.verification_link"
        :data-field-error="errors.verification_link ? '' : undefined"
        @update:model-value="update('verification_link', $event)"
      />
    </div>

    <div>
      <p class="text-sm font-medium text-azul-gris mb-1.5">
        Foto de la matrícula
        <span class="text-xs font-normal text-azul-medio">(opcional)</span>
      </p>
      <input
        ref="licenseInput"
        type="file"
        accept="image/*"
        class="hidden"
        @change="onLicense"
      />

      <button
        v-if="!licensePreview"
        type="button"
        class="w-full text-left border-2 border-dashed border-azul-medio/30 rounded-xl p-4 flex items-center gap-3 active:scale-[0.99] transition-transform"
        @click="pickLicense"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="text-azul-medio shrink-0"
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M17 8l-5-5-5 5" />
          <path d="M12 3v12" />
        </svg>
        <span>
          <span class="block text-sm font-medium text-dark"
            >Subí la foto de tu matrícula</span
          >
          <span class="block text-xs text-azul-medio"
            >Una foto o imagen donde se lea bien</span
          >
        </span>
      </button>

      <div v-else class="relative">
        <img
          :src="licensePreview"
          class="w-full max-h-52 object-cover rounded-xl border border-azul-medio/15"
          alt="Matrícula"
        />
        <button
          type="button"
          class="absolute top-2 right-2 w-7 h-7 rounded-button bg-dark/70 text-white flex items-center justify-center"
          aria-label="Quitar foto"
          @click="removeLicense"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>

    <div>
      <label
        for="pro_description"
        class="text-sm font-medium text-azul-gris block mb-1"
      >
        Descripción
        <span class="text-xs font-normal text-azul-medio">(opcional)</span>
      </label>
      <textarea
        id="pro_description"
        :value="modelValue.description"
        rows="3"
        maxlength="800"
        placeholder="Contá tu experiencia, especialidades, etc."
        class="w-full rounded-md border border-azul-gris/25 hover:border-azul-gris/40 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        @input="
          update('description', ($event.target as HTMLTextAreaElement).value)
        "
      />
      <p class="text-xs text-azul-medio text-right mt-1">
        {{ modelValue.description.length }}/800 caracteres
      </p>
      <p
        v-if="errors.description"
        data-field-error
        class="text-xs text-red-500 mt-1"
      >
        {{ errors.description }}
      </p>
    </div>
  </div>
</template>
