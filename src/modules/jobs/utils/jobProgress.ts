import type { RouteLocationRaw } from 'vue-router'
import type { Job } from '@/types/database'
import type { Tone } from '@/shared/utils/tones'
import type { IconName } from '@/shared/utils/icons'
import { formatCurrency } from '@/shared/utils/formatters'

// Qué muestra cada tarjeta de trabajo según su estado: la etiqueta, el avance
// (4 pasos) y el PRÓXIMO PASO (qué tiene que hacer ahora quien la mira).
// Vive en un solo lugar para que cliente y profesional vean siempre lo mismo
// para cada estado, en las listas y en los detalles.

export const STEPS = ['Publicado', 'Presupuestos', 'En proceso', 'Finalizado'] as const

export interface NextStep {
  text: string
  tone: Tone
  icon: IconName
  action?: { label: string; to: RouteLocationRaw }
}

export interface JobProgress {
  statusLabel: string
  statusTone: Tone
  step: number | null // 0 a 3 (índice de STEPS); null = sin barra de avance
  stepLabel: string
  next: NextStep | null
}

// Con quién es el trabajo, para la fila de persona de la tarjeta
export interface JobPersonInfo {
  name: string
  avatarUrl?: string | null
  rating?: number | null
  ratingCount?: number | null
  role: string
}

type ProgressJob = Pick<Job, 'id' | 'status'> & Partial<Pick<Job, 'accepted_quote_id' | 'completion_photos'>>

// El profesional ya subió las fotos y solo falta que el cliente confirme
export function isFinalizedByPro(job: ProgressJob): boolean {
  return job.status === 'in_progress' && (job.completion_photos?.length ?? 0) > 0
}

function firstName(name: string | null | undefined, fallback: string): string {
  return name?.trim().split(/\s+/)[0] || fallback
}

// ── Cliente ─────────────────────────────────────────────────────────────────
export function clientJobProgress(
  job: ProgressJob,
  ctx: { pendingQuotes?: number; minQuote?: number | null; proName?: string | null; rated?: boolean } = {}
): JobProgress {
  const detail = `/client/jobs/${job.id}`
  const pro = firstName(ctx.proName, 'el profesional')

  switch (job.status) {
    case 'cancelled':
      return { statusLabel: 'Cancelado', statusTone: 'rojo', step: null, stepLabel: '', next: null }

    case 'completed':
      return {
        statusLabel: 'Finalizado', statusTone: 'verde', step: 3, stepLabel: 'Trabajo finalizado',
        next: ctx.rated ? null : {
          text: `¿Cómo te fue con ${pro}?`, tone: 'amarillo', icon: 'star',
          action: { label: 'Calificar', to: detail }
        }
      }

    case 'in_progress':
      return isFinalizedByPro(job)
        ? {
            statusLabel: 'Para confirmar', statusTone: 'amarillo', step: 2, stepLabel: 'El profesional terminó el trabajo',
            next: {
              text: `${pro[0].toUpperCase()}${pro.slice(1)} terminó. Revisá el trabajo y confirmá.`, tone: 'amarillo', icon: 'check-circle',
              action: { label: 'Confirmar', to: detail }
            }
          }
        : {
            statusLabel: 'En proceso', statusTone: 'azul', step: 2, stepLabel: 'Trabajo en proceso',
            next: { text: `Esperando que ${pro} finalice el trabajo`, tone: 'neutral', icon: 'clock' }
          }

    case 'accepted':
      return {
        statusLabel: 'Por pagar', statusTone: 'amarillo', step: 2, stepLabel: 'Presupuesto aceptado',
        next: {
          text: `Pagá para que ${pro} empiece`, tone: 'azul', icon: 'credit-card',
          action: {
            label: 'Pagar',
            to: job.accepted_quote_id ? `/client/jobs/${job.id}/pay/${job.accepted_quote_id}` : detail
          }
        }
      }

    default: { // open / quoted
      const n = ctx.pendingQuotes ?? 0
      if (n > 0) {
        const price = ctx.minQuote != null ? formatCurrency(ctx.minQuote) : null
        return {
          statusLabel: `${n} presupuesto${n === 1 ? '' : 's'}`, statusTone: 'azul', step: 1, stepLabel: 'Recibiendo presupuestos',
          next: {
            text: n === 1
              ? `Tenés 1 presupuesto${price ? ` de ${price}` : ''}`
              : `${n} presupuestos${price ? `, desde ${price}` : ''}`,
            tone: 'azul', icon: 'arrow-right',
            action: { label: n === 1 ? 'Ver' : 'Comparar', to: detail }
          }
        }
      }
      return {
        statusLabel: 'Publicado', statusTone: 'neutral', step: 0, stepLabel: 'Esperando presupuestos',
        next: { text: 'Los presupuestos van a aparecer acá apenas lleguen', tone: 'neutral', icon: 'clock' }
      }
    }
  }
}

// ── Profesional ─────────────────────────────────────────────────────────────
export function proJobProgress(
  job: ProgressJob & Partial<Pick<Job, 'selected_professional_id'>>,
  ctx: { meId?: string | null; myQuoteStatus?: string | null; clientName?: string | null; rated?: boolean } = {}
): JobProgress {
  const client = firstName(ctx.clientName, 'el cliente')
  const assignedToMe = !!ctx.meId && job.selected_professional_id === ctx.meId

  if (job.status === 'cancelled') {
    return { statusLabel: 'Cancelado', statusTone: 'rojo', step: null, stepLabel: '', next: null }
  }
  // Mi presupuesto no fue el elegido (lo rechazaron o el trabajo es de otro)
  if (ctx.myQuoteStatus === 'rejected' || (job.selected_professional_id && !assignedToMe)) {
    return {
      statusLabel: 'No elegido', statusTone: 'neutral', step: null, stepLabel: '',
      next: { text: 'El cliente eligió otro presupuesto', tone: 'neutral', icon: 'x' }
    }
  }

  switch (job.status) {
    case 'completed':
      return {
        statusLabel: 'Finalizado', statusTone: 'verde', step: 3, stepLabel: 'Trabajo finalizado',
        next: ctx.rated ? null : {
          text: `Calificá a ${client}`, tone: 'amarillo', icon: 'star',
          action: { label: 'Calificar', to: `/professional/jobs/${job.id}/rate-client` }
        }
      }

    case 'in_progress':
      return isFinalizedByPro(job)
        ? {
            statusLabel: 'En revisión', statusTone: 'amarillo', step: 2, stepLabel: 'Fotos enviadas',
            next: { text: `Esperando que ${client} confirme la finalización`, tone: 'neutral', icon: 'clock' }
          }
        : {
            statusLabel: 'Pagado', statusTone: 'verde', step: 2, stepLabel: 'Trabajo en proceso',
            next: {
              text: 'Cuando termines, subí las fotos del trabajo', tone: 'amarillo', icon: 'camera',
              action: { label: 'Finalizar', to: `/professional/jobs/${job.id}/finish` }
            }
          }

    case 'accepted':
      return {
        statusLabel: 'Aceptado', statusTone: 'azul', step: 2, stepLabel: 'Presupuesto aceptado',
        next: { text: `Esperando que ${client} pague para empezar`, tone: 'neutral', icon: 'clock' }
      }

    default: // open / quoted, con mi presupuesto enviado
      return {
        statusLabel: 'Enviado', statusTone: 'neutral', step: 1, stepLabel: 'Presupuesto enviado',
        next: { text: 'Esperando la respuesta del cliente', tone: 'neutral', icon: 'clock' }
      }
  }
}

// Trabajo del feed (todavía sin presupuesto mío)
export function feedJobProgress(job: Pick<Job, 'id'>, quotesCount: number): JobProgress {
  return {
    statusLabel: quotesCount ? `${quotesCount} presupuesto${quotesCount === 1 ? '' : 's'}` : 'Nuevo',
    statusTone: quotesCount ? 'neutral' : 'azul',
    step: null,
    stepLabel: '',
    next: {
      text: quotesCount ? 'Mandá tu presupuesto y diferenciate' : 'Sé el primero en presupuestar',
      tone: 'azul', icon: 'send',
      action: { label: 'Presupuestar', to: `/professional/jobs/${job.id}` }
    }
  }
}

// Solicitud directa que me hicieron (todavía sin responder)
export function directRequestProgress(job: Pick<Job, 'id'>, clientName?: string | null): JobProgress {
  return {
    statusLabel: 'Directa',
    statusTone: 'terracota',
    step: null,
    stepLabel: '',
    next: {
      text: `${firstName(clientName, 'Un cliente')} te pidió un presupuesto`,
      tone: 'terracota', icon: 'send',
      action: { label: 'Responder', to: `/professional/jobs/${job.id}` }
    }
  }
}
