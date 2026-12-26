// Belönar en snabb reaktion vid start. Att hålla gasen när det blir "kör" är tjuvstart.
import { START_BOOST } from './config.ts'

export type StartResult = { jumped: true } | { jumped: false; reaction: number; boost: number }

export interface StartBoost {
  /** Sant tills föraren gett gas efter start; motorn går då på tomgång. */
  waiting(): boolean
  /**
   * Anropas varje fysiksteg. `result` sätts det steg då starten avgörs,
   * `acceleration` är boostens extra acceleration i m/s².
   */
  step(racing: boolean, throttle: boolean, dt: number): { result: StartResult | null; acceleration: number }
  reset(): void
}

export function boostFor(reaction: number): number {
  const { fullReaction, zeroReaction } = START_BOOST
  return Math.min(Math.max((zeroReaction - reaction) / (zeroReaction - fullReaction), 0), 1)
}

export function createStartBoost(): StartBoost {
  let waiting = true
  let heldBefore = false // gasade föraren under nedräkningen, i förra steget?
  let elapsed = 0
  let boost = 0
  let remaining = 0

  function step(racing: boolean, throttle: boolean, dt: number) {
    let result: StartResult | null = null
    if (!racing) {
      heldBefore = throttle
    } else if (waiting) {
      elapsed += dt
      if (throttle) {
        waiting = false
        if (heldBefore && elapsed <= dt) {
          result = { jumped: true }
        } else {
          boost = boostFor(elapsed)
          remaining = START_BOOST.seconds
          result = { jumped: false, reaction: elapsed, boost }
        }
      }
    }

    let acceleration = 0
    if (remaining > 0) {
      remaining -= dt
      if (throttle) acceleration = START_BOOST.acceleration * boost
    }
    return { result, acceleration }
  }

  function reset(): void {
    waiting = true
    heldBefore = false
    elapsed = 0
    boost = 0
    remaining = 0
  }

  return { waiting: () => waiting, step, reset }
}
