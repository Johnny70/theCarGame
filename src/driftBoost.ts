// Belönar en sladd: den laddar en skjuts som släpps loss när handbromsen släpps.
import { DRIFT_BOOST } from './config.ts'

export interface DriftBoost {
  /**
   * Anropas varje fysiksteg. `sliding` är sant när bilen sladdar med gas,
   * `handbrake` så länge knappen hålls. `released` är laddningen i det steg skjutsen utlöses.
   */
  step(sliding: boolean, handbrake: boolean, dt: number): { released: number; acceleration: number }
  /** Laddningen 0–1. */
  charge(): number
  boosting(): boolean
  /** Tappar både laddning och pågående skjuts, t.ex. vid en smäll. */
  reset(): void
}

export function createDriftBoost(): DriftBoost {
  let slid = 0 // sekunder sladd sedan handbromsen trycktes in
  let remaining = 0

  const charge = (): number => Math.min(slid / DRIFT_BOOST.fullSeconds, 1)

  function step(sliding: boolean, handbrake: boolean, dt: number) {
    let released = 0
    if (sliding) slid += dt
    else if (!handbrake && slid > 0) {
      if (slid >= DRIFT_BOOST.minSeconds) {
        released = charge()
        remaining = DRIFT_BOOST.seconds * released
      }
      slid = 0
    }

    const acceleration = remaining > 0 ? DRIFT_BOOST.acceleration : 0
    remaining = Math.max(remaining - dt, 0)
    return { released, acceleration }
  }

  function reset(): void {
    slid = 0
    remaining = 0
  }

  return { step, charge, boosting: () => remaining > 0, reset }
}
