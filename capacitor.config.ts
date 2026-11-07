import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.zapp.app',
  appName: 'Zapp',
  webDir: 'dist',
  // Azul de la cabecera/barra inferior: es lo que se ve detrás de la barra de estado
  backgroundColor: '#375B8B',
  plugins: {
    SystemBars: {
      // El WebView se embebe con padding: la app no queda debajo de la barra de estado
      insetsHandling: 'native',
      // Íconos claros sobre el azul
      style: 'DARK'
    }
  }
}

export default config
