import { SOUND } from './config.ts'

/** Hur mycket däcken skriker (0–1) utifrån farten i sidled i m/s. */
export function skidAmount(slip: number): number {
  const amount = (Math.abs(slip) - SOUND.skidStart) / (SOUND.skidFull - SOUND.skidStart)
  return Math.min(Math.max(amount, 0), 1)
}
