// Däckvärmningen före start: gasen spinner loss bakdäcken, snabba rattviftningar värmer
// framdäcken. Håll båda i det gröna; för mycket kokar dem.
import { PEDAL_PRESSED, TYRES } from './config.ts'

export interface Warmup {
  start(): void
  cancel(): void
  /** Anropas varje bildruta. Sant den bildruta värmningen blir klar. */
  step(throttle: number, steer: number, dt: number): boolean
  active(): boolean
  front(): number // 0–1
  rear(): number
  secondsLeft(): number
  /** Så många gånger bättre (eller sämre) greppet är. 1 med kalla däck. */
  grip(): number
  /** Kalla däck igen. */
  reset(): void
}

/** Greppet för en viss värme: kallt ger inget, grönt ger mest, överkokt kostar. */
export function gripFor(heat: number): number {
  if (heat > TYRES.greenTo) return TYRES.cookedGrip
  return 1 + (TYRES.bestGrip - 1) * Math.min(heat / TYRES.greenFrom, 1)
}

// Så långt in i det gröna värmer man, så att däcket inte hinner svalna ur det innan nästa tryck.
const REAR_MARGIN = 0.12
const FRONT_MARGIN = 0.06

/** Vad spelaren ska göra just nu för respektive axel. */
export function warmupAdvice(front: number, rear: number): { front: string; rear: string } {
  return {
    front: front < TYRES.greenFrom + FRONT_MARGIN ? 'VIFTA!' : 'STILLA',
    rear: rear < TYRES.greenFrom + REAR_MARGIN ? 'GASA!' : 'SLÄPP!',
  }
}

const inGreen = (heat: number): boolean => heat >= TYRES.greenFrom && heat <= TYRES.greenTo
const limit = (heat: number): number => Math.min(Math.max(heat, 0), 1)

export function createWarmup(): Warmup {
  let active = false
  let front = 0
  let rear = 0
  let grip = 1
  let elapsed = 0
  let held = 0 // sekunder båda varit gröna
  let side = 0 // dit ratten senast viftades

  function reset(): void {
    active = false
    front = rear = elapsed = held = side = 0
    grip = 1
  }

  function step(throttle: number, steer: number, dt: number): boolean {
    if (!active) return false
    elapsed += dt
    const gas = throttle > PEDAL_PRESSED
    rear = limit(rear + (gas ? (throttle * dt) / TYRES.rearSeconds : -TYRES.rearCooling * dt))
    front = limit(front - TYRES.frontCooling * dt)
    const turned = Math.abs(steer) > 0.5 ? Math.sign(steer) : 0
    if (turned !== 0 && turned !== side) {
      front = limit(front + TYRES.flickHeat)
      side = turned
    }
    held = inGreen(front) && inGreen(rear) ? held + dt : 0
    if (held < TYRES.holdSeconds && elapsed < TYRES.limitSeconds) return false
    active = false
    grip = (gripFor(front) + gripFor(rear)) / 2
    return true
  }

  return {
    start() {
      reset()
      active = true
    },
    cancel() {
      if (active) reset()
    },
    step,
    reset,
    active: () => active,
    front: () => front,
    rear: () => rear,
    secondsLeft: () => Math.max(TYRES.limitSeconds - elapsed, 0),
    grip: () => grip,
  }
}
