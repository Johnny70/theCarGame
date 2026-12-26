import { ENGINE, ENGINE_SOUND, SOUND } from './config.ts'

/** Hur mycket däcken skriker (0–1) utifrån farten i sidled i m/s. */
export function skidAmount(slip: number): number {
  const amount = (Math.abs(slip) - SOUND.skidStart) / (SOUND.skidFull - SOUND.skidStart)
  return Math.min(Math.max(amount, 0), 1)
}

/** Spelets varvtal (0–1) som motorljudets varvtal i rpm. */
export function realRpm(rpm: number, idleRpm: number): number {
  const progress = Math.max((rpm - ENGINE.idleRpm) / (1 - ENGINE.idleRpm), 0)
  return idleRpm + progress * (ENGINE_SOUND.redlineRpm - idleRpm)
}

/**
 * Styrkan för varje slinga vid ett visst varvtal. De två närmaste tonas över i varandra
 * med jämn effekt; `points` ska vara stigande.
 */
export function loopWeights(points: number[], rpm: number): number[] {
  let low = 0
  while (low < points.length - 2 && rpm > points[low + 1]) low++
  const position = Math.log(rpm / points[low]) / Math.log(points[low + 1] / points[low])
  const angle = (Math.min(Math.max(position, 0), 1) * Math.PI) / 2
  return points.map((_, i) => (i === low ? Math.cos(angle) : i === low + 1 ? Math.sin(angle) : 0))
}
