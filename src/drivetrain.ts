// Motorns tillstånd (varvtal, växel, start/stopp). Delas av ljudet och varvräknaren.
import { ENGINE, START_BOOST } from './config.ts'

export interface EngineState {
  running: boolean
  rpm: number // 0–1
  gear: string // 'N', 'R' eller 1–6
}

/** Låtsasväxellåda: växel (från 1) utifrån bilens fart i m/s. */
export function gearFor(speed: number): number {
  const index = ENGINE.gearTops.findIndex((top) => Math.abs(speed) < top)
  return index === -1 ? ENGINE.gearTops.length : index + 1
}

/** Varvtalet (0–1) som farten ger, utan hänsyn till gaspedalen. */
export function engineRpm(speed: number): number {
  const gear = gearFor(speed)
  const from = ENGINE.gearTops[gear - 2] ?? 0
  const progress = (Math.min(Math.abs(speed), ENGINE.topSpeed) - from) / (ENGINE.gearTops[gear - 1] - from)
  const low = gear === 1 ? ENGINE.idleRpm : ENGINE.shiftRpm
  return low + (1 - low) * progress
}

/** Start/stopp: motorn går medan bilen används och en liten stund efter. */
export function isEngineRunning(secondsStill: number): boolean {
  return secondsStill < ENGINE.stopDelay
}

const REV_RESPONSE = 8 // hur snabbt varven följer gasen på stället

const clamp = (rpm: number): number => Math.min(Math.max(rpm, ENGINE.idleRpm), 1)

/** `atStart` är sant tills föraren kommit iväg: motorn stängs då inte av, och gas varvar den. */
export function createDrivetrain(): (speed: number, pedal: boolean, dt: number, atStart?: boolean) => EngineState {
  let revs = ENGINE.idleRpm
  let secondsStill = Infinity // avstängd tills bilen används
  let previousGear = 1
  const follow = (target: number, rate: number, dt: number): void => {
    revs += (target - revs) * (1 - Math.exp(-rate * dt))
  }
  return (speed, pedal, dt, atStart = false) => {
    if (atStart) {
      follow(pedal ? START_BOOST.revRpm : ENGINE.idleRpm, REV_RESPONSE, dt)
      secondsStill = 0
      return { running: true, rpm: revs, gear: 'N' }
    }
    const moving = Math.abs(speed) > ENGINE.stillSpeed
    secondsStill = pedal || moving ? 0 : secondsStill + dt
    const running = isEngineRunning(secondsStill)
    if (!running) {
      revs = ENGINE.idleRpm
      return { running, rpm: 0, gear: 'N' }
    }

    const gear = gearFor(speed)
    if (gear < previousGear) revs = clamp(revs + ENGINE.blip)
    previousGear = gear
    const target = clamp(engineRpm(speed) + (pedal ? ENGINE.flare : moving ? -ENGINE.coastDrop : 0))
    follow(target, target > revs ? ENGINE.revRise : ENGINE.revFall, dt)

    let label = 'N'
    if (moving) label = speed < 0 ? 'R' : String(gear)
    return { running, rpm: revs, gear: label }
  }
}
