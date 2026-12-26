import type { Gate } from './track.ts'

export interface Point {
  x: number
  z: number
}

export interface LapState {
  running: boolean
  current: number // sekunder
  last: number | null
  best: number | null
  passed: number // antal passerade kontroller på det här varvet
}

export type LapEvent = 'started' | 'checkpoint' | 'lap' | 'record' | 'invalid' | null

export interface LapTimer {
  state(): Readonly<LapState>
  step(from: Point, to: Point, dt: number): LapEvent
  /** Avbryter pågående varv men behåller tiderna. */
  reset(): void
}

/** Hur stor del av förflyttningen som skett när porten passeras framåt, annars null. */
function crossing(gate: Gate, from: Point, to: Point): number | null {
  const before = (from.x - gate.x) * gate.dx + (from.z - gate.z) * gate.dz
  const after = (to.x - gate.x) * gate.dx + (to.z - gate.z) * gate.dz
  if (before >= 0 || after < 0) return null
  const fraction = before / (before - after)
  const x = from.x + (to.x - from.x) * fraction - gate.x
  const z = from.z + (to.z - from.z) * fraction - gate.z
  return Math.abs(x * gate.dz - z * gate.dx) <= gate.halfWidth ? fraction : null
}

export function createLapTimer(start: Gate, checkpoints: readonly Gate[], best: number | null = null): LapTimer {
  const state: LapState = { running: false, current: 0, last: null, best, passed: 0 }

  function step(from: Point, to: Point, dt: number): LapEvent {
    const atStart = crossing(start, from, to)
    if (atStart !== null) {
      let event: LapEvent = 'started'
      if (state.running) {
        if (state.passed === checkpoints.length) {
          const time = state.current + dt * atStart
          state.last = time
          event = state.best === null || time < state.best ? 'record' : 'lap'
          if (event === 'record') state.best = time
        } else {
          event = 'invalid'
        }
      }
      state.running = true
      state.current = dt * (1 - atStart)
      state.passed = 0
      return event
    }

    if (!state.running) return null
    state.current += dt
    const next = checkpoints[state.passed]
    if (next && crossing(next, from, to) !== null) {
      state.passed++
      return 'checkpoint'
    }
    return null
  }

  function reset(): void {
    state.running = false
    state.current = 0
    state.passed = 0
  }

  return { state: () => state, step, reset }
}
