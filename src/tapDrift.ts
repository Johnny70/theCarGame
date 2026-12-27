// Arkadsladden: nudda bromsen i en sväng, så släpper bakändan och bilen svänger snävare.
// När den startar och slutar styrs av TAP_DRIFT.
import { PEDAL_PRESSED, TAP_DRIFT } from './config.ts'

export interface TapDriftInput {
  throttle: number
  brake: number
  steer: number
}

export interface TapDrift {
  /** Anropas varje fysiksteg. Svarar med sladdens håll (samma tecken som ratten), 0 utan sladd. */
  step(input: TapDriftInput, possible: boolean, dt: number): number
  reset(): void
}

export function createTapDrift(): TapDrift {
  let direction = 0
  let sliding = false // sant när gasen tagit över efter nudden
  let held = 0 // sekunder bromsen varit nere
  let waited = 0 // sekunder utan gas sedan bromsen släpptes
  let length = 0 // sekunder sladd
  let braking = false

  function reset(): void {
    direction = 0
    sliding = false
    held = waited = length = 0
  }

  function step({ throttle, brake, steer }: TapDriftInput, possible: boolean, dt: number): number {
    const pressed = brake > PEDAL_PRESSED
    const tapped = pressed && !braking
    braking = pressed
    if (!possible) {
      reset()
      return 0
    }
    if (tapped && Math.abs(steer) > TAP_DRIFT.minSteer) {
      reset()
      direction = Math.sign(steer)
    }
    if (direction === 0) return 0

    const gas = throttle > PEDAL_PRESSED
    held = pressed ? held + dt : 0
    waited = !gas && !pressed ? waited + dt : 0
    if (sliding) length += dt
    const along = steer * direction
    // Motstyrning avslutar alltid, liksom en riktig inbromsning innan sladden börjat.
    const over =
      along < -TAP_DRIFT.minSteer ||
      (TAP_DRIFT.needSteer > 0 && along <= TAP_DRIFT.minSteer) ||
      (sliding && !gas && TAP_DRIFT.needGas > 0) ||
      (!sliding && !gas && (held > TAP_DRIFT.tapSeconds || waited > TAP_DRIFT.waitSeconds)) ||
      (TAP_DRIFT.maxSeconds > 0 && length >= TAP_DRIFT.maxSeconds)
    if (over) reset()
    else if (gas) sliding = true
    return sliding ? direction : 0
  }

  return { step, reset }
}
