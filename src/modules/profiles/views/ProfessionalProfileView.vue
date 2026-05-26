<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useProfiles } from '@/modules/profiles/composables/useProfiles'
import { useAuth } from '@/modules/auth/composables/useAuth'
import { supabase } from '@/lib/supabase'
import type { ServiceCategory } from '@/types/database'
import AppInput from '@/shared/components/AppInput.vue'
import AppButton from '@/shared/components/AppButton.vue'
import AppCard from '@/shared/components/AppCard.vue'
import AppSpinner from '@/shared/components/AppSpinner.vue'

const auth = useAuthStore()
const { updateProfile } = useProfiles()
const { logout } = useAuth()

const loading = ref(false)
const loadingCats = ref(true)
const allCategories = ref<ServiceCategory[]>([])
const myCategories = ref<string[]>([])

const form = ref({
  full_name: auth.profile?.full_name ?? '',
  phone: auth.profile?.phone ?? '',
  city: auth.profile?.city ?? '',
  province: auth.profile?.province ?? '',
  address: auth.profile?.address ?? '',
  professional_title: auth.profile?.professional_title ?? '',
  description: auth.profile?.description ?? ''
})

watch(() => auth.profile, (p) => {
  if (p) {
    form.value = {
      full_name: p.full_name ?? '',
      phone: p.phone ?? '',
      city: p.city ?? '',
      province: p.province ?? '',
      address: p.address ?? '',
      professional_title: p.professional_title ?? '',
      description: p.description ?? ''
    }
  }
})

onMounted(async () => {
  const [{ data: cats }, { data: myServs }] = await Promise.all([
    supabase.from('service_categories').select('*').eq('is_active', true).order('name'),
    supabase.from('professional_services').select('category_id').eq('professional_id', auth.user!.id)
  ])
  allCategories.value = cats ?? []
  myCategories.value = (myServs ?? []).map(s => s.category_id)
  loadingCats.value = false
})

async function toggleCategory(catId: string) {
  if (!auth.user?.id) return
  if (myCategories.value.includes(catId)) {
    await supabase.from('professional_services')
      .delete().eq('professional_id', auth.user.id).eq('category_id', catId)
    myCategories.value = myCategories.value.filter(c => c !== catId)
  } else {
    await supabase.from('professional_services')
      .insert({ professional_id: auth.user.id, category_id: catId })
    myCategories.value = [...myCategories.value, catId]
  }
}

async function save() {
  loading.value = true
  try {
    await updateProfile({
      full_name: form.value.full_name,
      phone: form.value.phone || null,
      city: form.value.city || null,
      province: form.value.province || null,
      address: form.value.address || null,
      professional_title: form.value.professional_title || null,
      description: form.value.description || null
    })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="px-4 py-6">
    <div class="flex items-center gap-4 mb-6">
      <div class="w-16 h-16 rounded-full bg-terracota/20 flex items-center justify-center text-2xl font-bold text-terracota">
        {{ auth.profile?.full_name?.charAt(0)?.toUpperCase() ?? '?' }}
      </div>
      <div>
        <h1 class="text-xl font-bold text-dark">{{ auth.profile?.full_name }}</h1>
        <p class="text-sm text-azul-gris">{{ auth.profile?.professional_title }}</p>
        <p class="text-xs text-azul-gris/60">DNI {{ auth.profile?.dni }}</p>
      </div>
    </div>

    <AppCard class="mb-5">
      <div class="grid grid-cols-3 divide-x divide-azul-gris/10 text-center">
        <div>
          <p class="text-xl font-bold text-dark">⭐ {{ Number(auth.profile?.rating_avg ?? 0).toFixed(1) }}</p>
          <p class="text-xs text-azul-gris mt-0.5">Calificación</p>
        </div>
        <div>
          <p class="text-xl font-bold text-dark">{{ auth.profile?.rating_count ?? 0 }}</p>
          <p class="text-xs text-azul-gris mt-0.5">Reseñas</p>
        </div>
        <div>
          <p class="text-xl font-bold text-dark">{{ auth.profile?.cancelled_jobs_count ?? 0 }}</p>
          <p class="text-xs text-azul-gris mt-0.5">Cancelados</p>
        </div>
      </div>
    </AppCard>

    <!-- Categories -->
    <div class="mb-5">
      <h2 class="text-sm font-semibold text-dark mb-2">Mis rubros</h2>
      <AppSpinner v-if="loadingCats" size="sm" />
      <div v-else class="flex flex-wrap gap-2">
        <button
          v-for="cat in allCategories"
          :key="cat.id"
          type="button"
          :class="[
            'px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
            myCategories.includes(cat.id)
              ? 'bg-terracota text-white border-terracota'
              : 'bg-white text-azul-gris border-azul-gris/25 hover:border-terracota/50'
          ]"
          @click="toggleCategory(cat.id)"
        >
          {{ cat.name }}
        </button>
      </div>
    </div>

    <form @submit.prevent="save" class="flex flex-col gap-4">
      <AppInput v-model="form.full_name" label="Nombre completo" required />
      <AppInput v-model="form.professional_title" label="Título profesional" />
      <AppInput v-model="form.phone" label="Teléfono" type="tel" />
      <div class="grid grid-cols-2 gap-3">
        <AppInput v-model="form.city" label="Ciudad" />
        <AppInput v-model="form.province" label="Provincia" />
      </div>
      <AppInput v-model="form.address" label="Dirección" />
      <div>
        <label class="text-sm font-medium text-azul-gris block mb-1">Descripción</label>
        <textarea
          v-model="form.description"
          rows="3"
          placeholder="Contá tu experiencia..."
          class="w-full rounded-md border border-azul-gris/25 bg-white px-3 py-2.5 text-sm text-dark placeholder:text-azul-gris/40 focus:outline-none focus:ring-2 focus:ring-azul-acero resize-none"
        />
      </div>
      <AppButton type="submit" :loading="loading" full>Guardar cambios</AppButton>
    </form>

    <AppButton variant="danger" full class="mt-6" @click="logout">
      Cerrar sesión
    </AppButton>
  </div>
</template>
