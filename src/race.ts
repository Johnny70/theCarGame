// Loppets regler: nedräkning, varv, kontroller, mellantider och rekord.
import { RACE } from './config.ts'
import { MAX_RUN_SECONDS, type Pose, type Run, type Sample, SAMPLE_INTERVAL } from './ghost.ts'
import type { Gate } from './trackBuilder.ts'

export interface Point {
  x: number
  z: number
}

/** Någon annans försök att köra mot. */
export interface Rival {
  name: string
  run: Run
}

export interface RaceState {
  phase: 'countdown' | 'racing' | 'finished'
  countdown: number // sekunder kvar
  countdownTotal: number
  time: number
  lap: number // 1 till laps
  laps: number
  passed: number // passerade kontroller på det här varvet
  delta: number | null // senaste mellantiden mot rivalen eller rekordet, negativt är snabbare
  rival: Rival | null
  best: Run | null
  record: boolean // det avslutade försöket blev rekord
}

export type RaceEvent = 'count' | 'go' | 'split' | 'missed' | 'finished' | null

export interface Race {
  state(): Readonly<RaceState>
  /** Anropas efter varje fysiksteg med bilens läge före och efter. */
  step(from: Point, to: Point, pose: Pose, dt: number): RaceEvent
  /** Det avslutade loppets körning, för reprisen; null innan man gått i mål. */
  recording(): Run | null
  /** Byter vilket rekord loppet jämförs med, t.ex. vid byte av körsätt. */
  load(best: Run | null): void
  /** Väljer någon annans spöke att mäta mellantiderna mot; null för det egna rekordet. */
  chase(rival: Rival | null): void
  /** Börjar om med en ny nedräkning. */
  restart(countdownSeconds?: number): void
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

export function createRace(
  finishGate: Gate,
  checkpoints: readonly Gate[],
  laps: number,
  saved: Run | null = null,
  recordable: () => boolean = () => true, // falskt för försök som inte får räknas
): Race {
  let rival: Rival | null = null
  const fresh = (best: Run | null, seconds: number = RACE.countdownSeconds): RaceState => ({
    phase: 'countdown',
    countdown: seconds,
    countdownTotal: seconds,
    time: 0,
    lap: 1,
    laps,
    passed: 0,
    delta: null,
    rival,
    best,
    record: false,
  })
  let state = fresh(saved)
  let splits: number[] = []
  let samples: Sample[] = []

  function split(time: number): void {
    const reference = (state.rival?.run ?? state.best)?.splits[splits.length]
    splits.push(time)
    state.delta = reference === undefined ? null : time - reference
  }

  function finish(time: number, pose: Pose): void {
    state.phase = 'finished'
    state.time = time
    // Mållinjen passerades mitt i ett steg; inga mätpunkter får ligga efter sluttiden.
    while (samples.length > 1 && samples.at(-1)![0] >= time) samples.pop()
    samples.push([time, ...pose])
    state.record = recordable() && time <= MAX_RUN_SECONDS && (!state.best || time < state.best.time)
    if (state.record) state.best = { time, splits, samples }
  }

  function count(pose: Pose, dt: number): RaceEvent {
    const before = state.countdown
    state.countdown -= dt
    if (state.countdown <= 1e-9) {
      state.phase = 'racing'
      state.countdown = 0
      samples = [[0, ...pose]]
      return 'go'
    }
    return before === state.countdownTotal || Math.ceil(state.countdown) < Math.ceil(before) ? 'count' : null
  }

  function step(from: Point, to: Point, pose: Pose, dt: number): RaceEvent {
    if (state.phase === 'countdown') return count(pose, dt)
    if (state.phase === 'finished') return null

    const previous = state.time
    state.time += dt
    if (state.time - samples.at(-1)![0] >= SAMPLE_INTERVAL && state.time <= MAX_RUN_SECONDS) {
      samples.push([state.time, ...pose])
    }

    const next = checkpoints[state.passed]
    if (next && crossing(next, from, to) !== null) {
      state.passed++
      split(state.time)
      return 'split'
    }

    const atLine = crossing(finishGate, from, to)
    // Utan passerade kontroller är det själva starten (eller en vändning vid linjen).
    if (atLine === null || state.passed === 0) return null
    if (state.passed < checkpoints.length) {
      // Varvet körs om; mellantiderna för det strykes.
      splits.length -= state.passed
      state.passed = 0
      state.delta = null
      return 'missed'
    }
    const time = previous + dt * atLine
    split(time)
    state.passed = 0
    if (state.lap === laps) {
      finish(time, pose)
      return 'finished'
    }
    state.lap++
    return 'split'
  }

  function restart(countdownSeconds?: number): void {
    state = fresh(state.best, countdownSeconds)
    splits = []
    samples = []
  }

  const recording = (): Run | null =>
    state.phase === 'finished' && samples.length > 1 ? { time: state.time, splits, samples } : null

  const load = (best: Run | null): void => {
    state.best = best
  }

  const chase = (next: Rival | null): void => {
    rival = next
    state.rival = next
  }

  return { state: () => state, step, load, chase, restart, recording }
}
