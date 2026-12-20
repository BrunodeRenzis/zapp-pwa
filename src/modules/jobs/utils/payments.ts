const PAYMENT_TYPES: Record<string, string> = {
  account_money: 'Dinero en cuenta',
  credit_card: 'Tarjeta de crédito',
  debit_card: 'Tarjeta de débito',
  prepaid_card: 'Tarjeta prepaga',
  ticket: 'Efectivo',
  simulado: 'Pago simulado'
}

export function paymentMethodLabel(type: string | null | undefined): string {
  return PAYMENT_TYPES[type ?? ''] ?? 'MercadoPago'
}

export function receiptNumber(paymentId: string): string {
  return `ZP-${paymentId.replace(/-/g, '').slice(0, 8).toUpperCase()}`
}
