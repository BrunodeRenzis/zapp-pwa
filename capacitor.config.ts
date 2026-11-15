import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.zapp.app',
  appName: 'Zapp',
  webDir: 'dist',
  backgroundColor: '#375B8B',
  plugins: {
    SystemBars: {
      insetsHandling: 'native',
      style: 'DARK'
    }
  }
}

export default config
