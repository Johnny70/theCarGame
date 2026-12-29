import { ENGINE, ENGINE_FX, SOUND, ROAR } from './config.ts'

/** Hur mycket däcken skriker (0–1) utifrån farten i sidled i m/s. */
export function skidAmount(slip: number): number {
  const amount = (Math.abs(slip) - SOUND.skidStart) / (SOUND.skidFull - SOUND.skidStart)
  return Math.min(Math.max(amount, 0), 1)
}

interface PedalState {
  throttle: boolean
  gear: number
}

/** Hur många eftertändningar det ska smälla när gasen eller växeln ändras. */
export function popCount(before: PedalState, now: PedalState, rpm: number): number {
  if (rpm < ENGINE_FX.popMinRpm) return 0
  if (before.throttle && !now.throttle) return ENGINE_FX.popsOnLift + Math.round(rpm * ENGINE_FX.popsOnLift)
  if (!now.throttle && now.gear < before.gear && now.gear > 0) return ENGINE_FX.popsOnDownshift
  if (now.throttle && now.gear > before.gear && before.gear > 0) return ENGINE_FX.popsOnUpshift
  return 0
}

/** Spelets varvtal som andel av vägen från tomgång till rödlinje. */
export function revProgress(rpm: number): number {
  return Math.max((rpm - ENGINE.idleRpm) / (1 - ENGINE.idleRpm), 0)
}

/** Spelets varvtal (0–1) som motorljudets varvtal i rpm. */
export function realRpm(rpm: number, idleRpm: number, redlineRpm: number): number {
  return idleRpm + revProgress(rpm) * (redlineRpm - idleRpm)
}

/**
 * Styrkan för varje slinga vid ett visst varvtal. De två närmaste tonas över i varandra
 * med jämn effekt; `points` ska vara stigande.
 */
export function loopWeights(points: number[], rpm: number): number[] {
  let low = 0
  while (low < points.length - 2 && rpm > points[low + 1]) low++
  const position = Math.log(rpm / points[low]) / Math.log(points[low + 1] / points[low])
  const angle = (Math.min(Math.max(position, 0), 1) * Math.PI) / 2
  return points.map((_, i) => (i === low ? Math.cos(angle) : i === low + 1 ? Math.sin(angle) : 0))
}

/** Motorns tändfrekvens i hertz vid spelets varvtal (0–1), så som den låter. */
export function firingHz(rpm: number): number {
  return (realRpm(rpm, ROAR.loops[0], ROAR.topRpm) / 60) * ENGINE_FX.firingsPerRev
}

export interface Pop {
  time: number // sekunder efter gassläppet
  hz: number // tändfrekvensen just då
  strength: number // 0–1
}

/**
 * Smällarna i en omgång. Varje mellanrum är ett helt antal tändningar, och varvet faller
 * under tiden, så att de glesnar och mörknar i takt med motorn.
 */
export function popPlan(count: number, hz: number, random: () => number = Math.random): Pop[] {
  let time = 0.02
  return Array.from({ length: count }, (_, i) => {
    const now = hz * Math.max(1 - ENGINE_FX.popRevDrop * i, 0.4)
    if (i > 0) {
      const firings = Math.round(ENGINE_FX.popGapMin + random() ** 2 * (ENGINE_FX.popGapMax - ENGINE_FX.popGapMin))
      time += firings / now
    }
    return { time, hz: now, strength: i === 0 ? 1 : 0.3 + random() * 0.6 }
  })
}

/**
 * Ljudvågen för en smäll, med toppen på 1: en vass front och ett kort muller som studsar i
 * avgasröret. Röränden vänder på trycket, så varje studs kommer tillbaka omvänd.
 */
export function popSamples(sampleRate: number, random: () => number = Math.random): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(sampleRate * ENGINE_FX.popSeconds))
  const delay = Math.round(sampleRate * ENGINE_FX.popPipeSeconds)
  const smoothing = 1 - Math.exp((-2 * Math.PI * ENGINE_FX.popBodyHz) / sampleRate)
  let body = 0
  let echo = 0
  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate
    const noise = random() * 2 - 1
    body += smoothing * (noise - body)
    const crack = noise * Math.exp(-time / ENGINE_FX.popCrackSeconds)
    const rumble = body * 2 * Math.exp(-time / ENGINE_FX.popBodySeconds)
    const front = i < delay / 2 ? 1 : 0
    // Studsen tappar diskant på vägen.
    echo += 0.5 * ((i < delay ? 0 : samples[i - delay]) - echo)
    samples[i] = front + crack + rumble - ENGINE_FX.popPipeFeedback * echo
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  // Slutet tonas ned så att det inte knäpper när bufferten tar slut.
  const fade = samples.length / 4
  return samples.map((sample, i) => (sample / peak) * Math.min((samples.length - i) / fade, 1))
}
