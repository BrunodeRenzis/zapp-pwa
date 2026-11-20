export type Tone = 'neutral' | 'azul' | 'amarillo' | 'verde' | 'rojo' | 'terracota'

export const TONE_SOFT: Record<Tone, string> = {
  neutral: 'bg-azul-medio/10 text-azul-medio',
  azul: 'bg-azul-acero/10 text-azul-acero',
  amarillo: 'bg-amarillo/30 text-dark',
  verde: 'bg-green-600/10 text-green-700',
  rojo: 'bg-red-500/10 text-red-600',
  terracota: 'bg-terracota/10 text-terracota'
}

export const TONE_SOLID: Record<Tone, string> = {
  neutral: 'bg-azul-medio hover:bg-azul-medio/90 text-white',
  azul: 'bg-azul-acero hover:bg-azul-acero-dark text-white',
  amarillo: 'bg-amarillo hover:bg-amarillo-dark text-dark',
  verde: 'bg-green-600 hover:bg-green-700 text-white',
  rojo: 'bg-red-500 hover:bg-red-600 text-white',
  terracota: 'bg-terracota hover:bg-terracota-dark text-white'
}
