const PUNTAJE_BASE = 4
const RESENAS_BASE = 3
const PLUS_PREMIUM = 0.3

export function rankingScore(average: number | null | undefined, count: number | null | undefined): number {
  const reviews = Math.max(0, Number(count ?? 0))
  const avg = Number(average ?? 0)
  return (PUNTAJE_BASE * RESENAS_BASE + avg * reviews) / (RESENAS_BASE + reviews)
}

export function relevanceScore(average: number | null | undefined, count: number | null | undefined, isPremium: boolean | null | undefined): number {
  return rankingScore(average, count) + (isPremium ? PLUS_PREMIUM : 0)
}
