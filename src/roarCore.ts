// F1-ljudet: simulerade motorslingor uppskruvade till bisurr. Botten filtreras bort och
// diskanten lyfts.
// Rena beräkningar utan Web Audio, så att de kan testas. roarWorklet.ts kör dem i spelet.
import { ROAR } from './config.ts'

export interface RoarLoop {
  rpm: number // varvtalet slingan är inspelad på
  data: Float32Array
}

export interface RoarInput {
  rev: number // 0 tomgång, 1 högsta varv
  load: number // 0 släppt gas, 1 full gas
  pitch: number
}

export interface Roar {
  render(out: Float32Array, input: RoarInput): void
}

type Step = (x: number) => number

/** Andra ordningens filter (RBJ:s formler). */
export function createFilter(sampleRate: number, kind: 'lowpass' | 'highpass' | 'peak', hz: number, q = 0.7, gainDb = 0): Step {
  const w = (2 * Math.PI * hz) / sampleRate
  const c = Math.cos(w)
  const alpha = Math.sin(w) / (2 * q)
  const A = 10 ** (gainDb / 40)
  const [b0, b1, b2, a0, a1, a2] =
    kind === 'highpass' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + alpha, -2 * c, 1 - alpha]
    : kind === 'lowpass' ? [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + alpha, -2 * c, 1 - alpha]
    : [1 + alpha * A, -2 * c, 1 - alpha * A, 1 + alpha / A, -2 * c, 1 - alpha / A]
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  return (x) => {
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}

/** Slingorna vid ett visst varvtal, tonade mellan de två närmaste. `loops` ska vara stigande. */
function createLayer(loops: readonly RoarLoop[], topRpm: number): (rev: number, pitch: number) => number {
  const positions = loops.map(() => 0)
  const idleRpm = loops[0].rpm
  const loopTop = loops[loops.length - 1].rpm
  let low = 0
  let gainLow = 1
  let gainHigh = 0
  let lastRev = -1
  return (rev, pitch) => {
    if (rev !== lastRev) {
      lastRev = rev
      const source = idleRpm + rev * (loopTop - idleRpm) // vilka slingor som används
      low = 0
      while (low < loops.length - 2 && source > loops[low + 1].rpm) low++
      const t = Math.log(source / loops[low].rpm) / Math.log(loops[low + 1].rpm / loops[low].rpm)
      const angle = (Math.min(Math.max(t, 0), 1) * Math.PI) / 2
      gainLow = Math.cos(angle)
      gainHigh = Math.sin(angle)
    }
    const rpm = (idleRpm + rev * (topRpm - idleRpm)) * pitch
    for (let i = 0; i < loops.length; i++) positions[i] = (positions[i] + rpm / loops[i].rpm) % loops[i].data.length
    const read = (i: number): number => {
      const { data } = loops[i]
      const at = Math.floor(positions[i])
      const part = positions[i] - at
      return data[at] * (1 - part) + data[(at + 1) % data.length] * part
    }
    return gainLow * read(low) + gainHigh * read(low + 1)
  }
}

export function createRoar(sampleRate: number, loops: readonly RoarLoop[]): Roar {
  const top = createLayer(loops, ROAR.topRpm)
  const tone = [
    createFilter(sampleRate, 'highpass', 350),
    createFilter(sampleRate, 'peak', 3000, 1, 10),
    createFilter(sampleRate, 'peak', 5000, 1.5, 7),
  ]
  let rev = 0
  let load = 0
  const smoothing = 1 - Math.exp(-1 / (0.006 * sampleRate))

  function render(out: Float32Array, input: RoarInput): void {
    for (let i = 0; i < out.length; i++) {
      rev += (input.rev - rev) * smoothing
      load += (input.load - load) * smoothing
      // Tystare när gasen släpps, men inte på tomgång.
      const moving = Math.min(rev * 20, 1)
      const loudness = 0.7 * (1 - moving) + (0.45 + 0.55 * load) * moving
      const sample = tone.reduce((v, filter) => filter(v), top(rev, input.pitch) * loudness)
      out[i] = Math.tanh(ROAR.drive * sample) * ROAR.outputGain
    }
  }

  return { render }
}
