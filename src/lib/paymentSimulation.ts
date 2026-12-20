import { invokeFunction, functionErrorMessage } from '@/lib/functions'

export async function isPaymentSimulationEnabled(): Promise<boolean> {
  const { data, error } = await invokeFunction<{ simulacion?: boolean }>('create-preference', { consultar_simulacion: true })
  return !error && data?.simulacion === true
}

export async function simulatePayment(functionName: string, body: Record<string, unknown>): Promise<string> {
  const { data, error } = await invokeFunction<{ simulado?: boolean; payment_id?: string }>(functionName, { ...body, simular: true })
  if (error || !data?.simulado || !data.payment_id) {
    const detail = error ? await functionErrorMessage(error) : null
    throw new Error(detail ?? 'No se pudo simular el pago.')
  }
  return data.payment_id
}
