import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://gsdloypnhwsagdkkiwwo.supabase.co'
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdzZGxveXBuaHdzYWdka2tpd3dvIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NzgzMDk2MSwiZXhwIjoyMDkzNDA2OTYxfQ.PpOEBYmPiNmwiafTSzElm0TX3YQhvijRAsJtwbtx7LU'

const users = [
  { email: 'axel.cuz@davinci.edu.ar', uid: 'c536fdf3-396a-4d00-9ca4-65ef6f105abb' },
  { email: 'bruno.derenzis@davinci.edu.ar', uid: '5e7f7289-8d26-49ce-9118-fba95bb8d638' },
  { email: 'rickyfarizano@gmail.com', uid: '21496993-ff3e-4ef8-a301-49ba0ce30d71' }
]

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function updatePasswords() {
  console.log('🔄 Actualizando contraseñas...\n')

  for (const user of users) {
    try {
      const { error } = await adminClient.auth.admin.updateUserById(user.uid, {
        password: 'Davinci1234'
      })

      if (error) {
        console.log(`❌ ${user.email}: ${error.message}`)
      } else {
        console.log(`✅ ${user.email}: Contraseña actualizada`)
      }
    } catch (err) {
      console.log(`⚠️ ${user.email}: ${err instanceof Error ? err.message : 'Error desconocido'}`)
    }
  }

  console.log('\n✨ Completado')
}

updatePasswords()
