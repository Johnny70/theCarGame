// Motorns tillstånd (varvtal, växel, start/stopp). Delas av ljudet och varvräknaren.
import { ENGINE } from './config.ts'

export interface EngineState {
  running: boolean
  rpm: number // 0–1
  gear: string // 'N', 'R' eller 1–6
}

/** Låtsasväxellåda: växel (från 1) utifrån bilens fart i m/s. */
export function gearFor(speed: number): number {
  const gearSpan = ENGINE.topSpeed / ENGINE.gears
  return Math.min(Math.floor(Math.abs(speed) / gearSpan), ENGINE.gears - 1) + 1
}

export function engineRpm(speed: number): number {
  const gear = gearFor(speed)
  const progress = Math.min(Math.abs(speed), ENGINE.topSpeed) / (ENGINE.topSpeed / ENGINE.gears) - (gear - 1)
  const low = gear === 1 ? ENGINE.idleRpm : ENGINE.shiftRpm
  return low + (1 - low) * progress
}

/** Start/stopp: motorn går medan bilen används och en liten stund efter. */
export function isEngineRunning(secondsStill: number): boolean {
  return secondsStill < ENGINE.stopDelay
}

export function createDrivetrain(): (speed: number, pedal: boolean, dt: number) => EngineState {
  let secondsStill = Infinity // avstängd tills bilen används
  return (speed, pedal, dt) => {
    const moving = Math.abs(speed) > ENGINE.stillSpeed
    secondsStill = pedal || moving ? 0 : secondsStill + dt
    const running = isEngineRunning(secondsStill)
    let gear = 'N'
    if (running && moving) gear = speed < 0 ? 'R' : String(gearFor(speed))
    return { running, rpm: running ? engineRpm(speed) : 0, gear }
  }
}
