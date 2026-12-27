// Kartsladden: hoppa in med handbromsen i en sväng. Sladden låses åt det hållet, ratten
// väljer hur snäv den blir och ju längre den hålls, desto större turbo när man släpper.
import { KART, PEDAL_PRESSED } from './config.ts'

export interface KartInput {
  throttle: number
  steer: number
  handbrake: boolean
}

export interface KartDrift {
  /** Anropas varje fysiksteg. */
  step(input: KartInput, possible: boolean, dt: number): void
  /** Sladdens håll, samma tecken som ratten. 0 utan sladd. */
  direction(): number
  /** Färdriktningens vridning, radianer/s. */
  turnRate(): number
  /** 0–3: hur många turbosteg som är laddade. */
  level(): number
  /** Laddningen 0–1 mot sista steget. */
  charge(): number
  /** Turbons acceleration just nu, m/s². */
  boost(): number
  /** Hoppet just nu, 0–1. Bara till bilden. */
  hop(): number
  reset(): void
}

export function createKartDrift(): KartDrift {
  let direction = 0
  let turn = 0
  let charged = 0 // sekunder, snävare sladd räknas fortare
  let boostLeft = 0
  let hopLeft = 0
  let since = Infinity // sekunder sedan knappen trycktes in
  let held = false

  const level = (): number => KART.levels.filter((seconds) => charged >= seconds).length

  function reset(): void {
    direction = turn = charged = boostLeft = hopLeft = 0
    since = Infinity
    held = false
  }

  function step({ throttle, steer, handbrake }: KartInput, possible: boolean, dt: number): void {
    const pressed = handbrake && !held
    held = handbrake
    since = pressed ? 0 : since + dt
    boostLeft = Math.max(boostLeft - dt, 0)
    hopLeft = Math.max(hopLeft - dt, 0)
    if (pressed && possible) hopLeft = KART.hopSeconds

    if (direction !== 0 && !handbrake) {
      const steps = level()
      if (steps > 0) boostLeft = KART.boostSeconds[steps - 1]
      direction = charged = 0
    }
    // Tappad fart, släppt gas eller en sarg bryter sladden utan turbo.
    if (!possible || throttle <= PEDAL_PRESSED) {
      direction = charged = 0
      return
    }
    // Hållet får väljas strax efter hoppet också.
    if (direction === 0 && handbrake && since <= KART.lateSeconds && Math.abs(steer) > KART.minSteer) {
      direction = Math.sign(steer)
    }
    if (direction === 0) return
    const inward = steer * direction
    turn = direction * (KART.turnMid + KART.turnRange * inward)
    charged += dt * (1 + KART.tightBonus * Math.max(inward, 0))
  }

  return {
    step,
    reset,
    direction: () => direction,
    turnRate: () => (direction === 0 ? 0 : turn),
    level,
    charge: () => Math.min(charged / KART.levels[KART.levels.length - 1], 1),
    boost: () => (boostLeft > 0 ? KART.acceleration : 0),
    hop: () => Math.sin((Math.PI * hopLeft) / KART.hopSeconds),
  }
}
