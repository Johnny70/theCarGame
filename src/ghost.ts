// Spökbilen: spelar in det pågående varvet och sparar det snabbaste.
import type { LapEvent, LapState } from './lapTimer.ts'

/** [tid i sekunder, x, y, z, qx, qy, qz, qw] */
export type Sample = [number, number, number, number, number, number, number, number]

export type Pose = [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number]

export interface Ghost {
  time: number
  samples: Sample[]
}

const SAMPLE_INTERVAL = 0.05 // sekunder
const MAX_LAP_SECONDS = 300 // längre varv sparas inte
const MAX_SAMPLES = MAX_LAP_SECONDS / SAMPLE_INTERVAL + 2

export interface GhostRecorder {
  best(): Ghost | null
  /** Anropas efter varje fysiksteg. Returnerar ett nytt spöke när ett varv slår det gamla. */
  record(event: LapEvent, lap: Readonly<LapState>, pose: Pose): Ghost | null
  /** Kastar det pågående varvet. */
  reset(): void
}

export function createGhostRecorder(saved: Ghost | null = null): GhostRecorder {
  let best = saved
  let samples: Sample[] | null = null

  function record(event: LapEvent, lap: Readonly<LapState>, pose: Pose): Ghost | null {
    let improved: Ghost | null = null
    if ((event === 'lap' || event === 'record') && samples && lap.last !== null) {
      samples.push([lap.last, ...pose])
      if (lap.last <= MAX_LAP_SECONDS && (!best || lap.last < best.time)) {
        best = improved = { time: lap.last, samples }
      }
    }

    // Varje passage av startlinjen börjar ett nytt varv.
    if (event === 'started' || event === 'lap' || event === 'record' || event === 'invalid') {
      samples = [[lap.current, ...pose]]
    } else if (samples && lap.running && lap.current - samples.at(-1)![0] >= SAMPLE_INTERVAL) {
      if (samples.length < MAX_SAMPLES) samples.push([lap.current, ...pose])
      else samples = null
    }
    return improved
  }

  return { best: () => best, record, reset: () => (samples = null) }
}

/** De två mätpunkterna runt en tid och hur långt mellan dem den ligger (0–1). */
export function sampleAt(ghost: Ghost, time: number): { from: Sample; to: Sample; alpha: number } | null {
  const { samples } = ghost
  if (time > ghost.time) return null
  let low = 0
  let high = samples.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (samples[middle][0] <= time) low = middle
    else high = middle
  }
  const from = samples[low]
  const to = samples[high]
  const span = to[0] - from[0]
  const alpha = span > 0 ? Math.min(Math.max((time - from[0]) / span, 0), 1) : 0
  return { from, to, alpha }
}

/** Tolkar ett sparat spöke; trasig eller orimlig data ignoreras. */
export function parseGhost(text: string | null): Ghost | null {
  if (!text) return null
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    console.warn('Sparat spöke är trasigt och ignoreras', error)
    return null
  }
  const { time, samples } = (data ?? {}) as Partial<Ghost>
  if (typeof time !== 'number' || !(time > 0 && time <= MAX_LAP_SECONDS)) return null
  if (!Array.isArray(samples) || samples.length < 2 || samples.length > MAX_SAMPLES) return null
  const valid = samples.every(
    (s, i) =>
      Array.isArray(s) && s.length === 8 && s.every(Number.isFinite) && (i === 0 || s[0] >= samples[i - 1][0]),
  )
  return valid ? { time, samples } : null
}
