import type { Conversation, Profile } from '@/types/database'
import type { Tone } from '@/shared/utils/tones'

// Estado del trabajo de una conversación (etiqueta de la lista y franja del chat)
export const CHAT_JOB_STATUS: Record<string, { label: string; tone: Tone }> = {
  accepted: { label: 'Por pagar', tone: 'amarillo' },
  in_progress: { label: 'En proceso', tone: 'azul' },
  completed: { label: 'Finalizado', tone: 'verde' },
  cancelled: { label: 'Cancelado', tone: 'rojo' }
}

// La otra persona de la conversación (para el cliente, el profesional y viceversa)
export function otherParty(conv: Conversation, userId: string): Profile | undefined {
  return conv.client_id === userId ? conv.professional : conv.client
}

// Cancelado: el chat queda solo para leer
export function isReadOnly(conv: Conversation | null | undefined): boolean {
  return conv?.job?.status === 'cancelled'
}
