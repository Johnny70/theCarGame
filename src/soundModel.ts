import { ENGINE, ENGINE_FX, SOUND } from './config.ts'

/** Hur mycket däcken skriker (0–1) utifrån farten i sidled i m/s. */
export function skidAmount(slip: number): number {
  const amount = (Math.abs(slip) - SOUND.skidStart) / (SOUND.skidFull - SOUND.skidStart)
  return Math.min(Math.max(amount, 0), 1)
}

interface PedalState {
  throttle: boolean
  gear: number
}

/** Hur många eftertändningar det ska smälla när gasen eller växeln ändras. */
export function popCount(before: PedalState, now: PedalState, rpm: number): number {
  if (rpm < ENGINE_FX.popMinRpm) return 0
  if (before.throttle && !now.throttle) return ENGINE_FX.popsOnLift + Math.round(rpm * ENGINE_FX.popsOnLift)
  if (!now.throttle && now.gear < before.gear && now.gear > 0) return ENGINE_FX.popsOnDownshift
  if (now.throttle && now.gear > before.gear && before.gear > 0) return ENGINE_FX.popsOnUpshift
  return 0
}

/** Spelets varvtal som andel av vägen från tomgång till rödlinje. */
export function revProgress(rpm: number): number {
  return Math.max((rpm - ENGINE.idleRpm) / (1 - ENGINE.idleRpm), 0)
}

/** Spelets varvtal (0–1) som motorljudets varvtal i rpm. */
export function realRpm(rpm: number, idleRpm: number, redlineRpm: number): number {
  return idleRpm + revProgress(rpm) * (redlineRpm - idleRpm)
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
