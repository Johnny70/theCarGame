// Ett sparat försök: tiden, mellantiderna och bilens väg (spökbilen).

/** [tid i sekunder, x, y, z, qx, qy, qz, qw] */
export type Sample = [number, number, number, number, number, number, number, number]

export type Pose = [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number]

export interface Run {
  time: number
  splits: number[] // tid vid varje passerad port
  samples: Sample[]
  car?: string // bilens id; saknas i rekord sparade före det
}

export const SAMPLE_INTERVAL = 0.05 // sekunder
export const MAX_RUN_SECONDS = 600 // längre försök sparas inte
const MAX_SAMPLES = MAX_RUN_SECONDS / SAMPLE_INTERVAL + 2

/** De två mätpunkterna runt en tid och hur långt mellan dem den ligger (0–1). */
export function sampleAt(run: Run, time: number): { from: Sample; to: Sample; alpha: number } | null {
  const { samples } = run
  if (time > run.time) return null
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

/** Tolkar ett sparat försök; trasig eller orimlig data ignoreras. */
export function parseRun(text: string | null): Run | null {
  if (!text) return null
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    console.warn('Sparat rekord är trasigt och ignoreras', error)
    return null
  }
  const { time, splits, samples, car } = (data ?? {}) as Partial<Run>
  if (typeof time !== 'number' || !(time > 0 && time <= MAX_RUN_SECONDS)) return null
  if (!Array.isArray(splits) || !splits.every(Number.isFinite)) return null
  if (!Array.isArray(samples) || samples.length < 2 || samples.length > MAX_SAMPLES) return null
  const valid = samples.every(
    (s, i) =>
      Array.isArray(s) && s.length === 8 && s.every(Number.isFinite) && (i === 0 || s[0] >= samples[i - 1][0]),
  )
  if (!valid) return null
  return typeof car === 'string' ? { time, splits, samples, car } : { time, splits, samples }
}
