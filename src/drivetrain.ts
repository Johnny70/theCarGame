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

interface Box {
  gear: number
  rpm: number // dit varvtalet är på väg
}

/**
 * Arkadväxellåda. Med gas klättrar varvet i egen takt, så att varje växel hinner sjunga
 * även när bilen redan är uppe i fart. Utan gas rullar varvet ned mot det farten ger.
 */
function shift(box: Box, speed: number, pedal: boolean, pressed: boolean, dt: number): Box {
  const reachable = gearFor(speed)
  if (!pedal) {
    const gear = Math.min(box.gear, reachable)
    const rpm = gear === reachable ? engineRpm(speed) - ENGINE.coastDrop : Math.max(box.rpm - dt * ENGINE.coastDrop, ENGINE.shiftRpm)
    return { gear, rpm }
  }
  // Mot en vägg eller i låg fart får lådan inte springa ifrån bilen.
  const highest = Math.min(reachable + 1, ENGINE.gearTops.length)
  const gear = Math.min(box.gear, highest)
  const low = gear === 1 ? ENGINE.idleRpm : ENGINE.shiftRpm
  // Trycket på gasen märks direkt.
  const from = Math.min(box.rpm, ENGINE.loadedMax) + (pressed ? ENGINE.flare : 0)
  const step = (dt * (ENGINE.loadedMax - low)) / ENGINE.gearSeconds
  if (gear < highest) {
    return from + step < ENGINE.loadedMax ? { gear, rpm: from + step } : { gear: gear + 1, rpm: ENGINE.shiftRpm }
  }
  // Sista växeln kryper allt långsammare upp och planar ut en bit under taket, så att motorn
  // inte ligger och skriker på raksträckan.
  const left = Math.max(ENGINE.cruiseMax - from, 0)
  return { gear, rpm: ENGINE.cruiseMax - left * Math.exp(-step / (ENGINE.cruiseMax - low)) }
}

/**
 * `neutral` är sant innan föraren kommit iväg och efter målgång: motorn stängs då inte av,
 * och gas varvar den utan att växla.
 * `airborne` är sant när hjulen släppt marken: då går motorn obelastad helt ut.
 */
export function createDrivetrain(): (speed: number, pedal: boolean, dt: number, neutral?: boolean, airborne?: boolean) => EngineState {
  let revs = ENGINE.idleRpm
  let secondsStill = Infinity // avstängd tills bilen används
  let box: Box = { gear: 1, rpm: ENGINE.idleRpm }
  let pressed = false
  const follow = (target: number, rate: number, dt: number): void => {
    revs += (target - revs) * (1 - Math.exp(-rate * dt))
  }
  return (speed, pedal, dt, neutral = false, airborne = false) => {
    if (neutral) {
      box = { gear: 1, rpm: ENGINE.idleRpm }
      follow(pedal ? START_BOOST.revRpm : ENGINE.idleRpm, REV_RESPONSE, dt)
      secondsStill = 0
      return { running: true, rpm: revs, gear: 'N' }
    }
    const moving = Math.abs(speed) > ENGINE.stillSpeed
    secondsStill = pedal || moving ? 0 : secondsStill + dt
    const running = isEngineRunning(secondsStill)
    if (!running) {
      revs = ENGINE.idleRpm
      box = { gear: 1, rpm: ENGINE.idleRpm }
      return { running, rpm: 0, gear: 'N' }
    }

    const previous = box.gear
    box = shift(box, speed, pedal, pedal && !pressed, dt)
    pressed = pedal
    if (box.gear < previous) revs = clamp(revs + ENGINE.blip)
    const target = airborne ? (pedal ? ENGINE.freeMax : clamp(box.rpm)) : Math.min(clamp(box.rpm), ENGINE.loadedMax)
    follow(target, target > revs ? ENGINE.revRise : ENGINE.revFall, dt)

    let label = 'N'
    if (moving) label = speed < 0 ? 'R' : String(box.gear)
    return { running, rpm: revs, gear: label }
  }
}
