import { loadLoop } from './loadLoop.ts'

/** En motorröst. rpm anges 0–1. */
export interface EngineVoice {
  name: string
  output: GainNode
  update(rpm: number, throttle: boolean, time: number): void
}

const SMOOTHING = 0.03 // sekunder

interface SynthSpec {
  name: string
  idleHz: number // tändningsfrekvens vid varvtal 0
  redlineHz: number // och vid varvtal 1
  harmonics: number[] // styrkan på varje överton i förhållande till halva tändningsfrekvensen
  drive: number // hur mycket ljudet förvrängs
  closedCutoff: number // Hz, lågpassfilter utan gas
  openCutoff: number // Hz, lågpassfilter med full gas vid rödlinjen
  resonanceHz: number // avgasrörets klang
}

const V10: SynthSpec = {
  name: 'V10',
  idleHz: 110,
  redlineHz: 620,
  harmonics: [0.15, 1, 0.25, 0.8, 0.2, 0.6, 0.15, 0.45, 0.1, 0.3, 0.05, 0.2],
  drive: 3,
  closedCutoff: 1400,
  openCutoff: 7500,
  resonanceHz: 1500,
}

const V8: SynthSpec = {
  name: 'V8',
  idleHz: 65,
  redlineHz: 340,
  harmonics: [0.7, 1, 0.6, 0.55, 0.45, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.1],
  drive: 5,
  closedCutoff: 900,
  openCutoff: 4500,
  resonanceHz: 700,
}

function distortionCurve(drive: number): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: 1024 }, (_, i) => Math.tanh(drive * (i / 511.5 - 1)))
}

function createSynthVoice(context: BaseAudioContext, spec: SynthSpec): EngineVoice {
  const oscillator = context.createOscillator()
  const imaginary = new Float32Array([0, ...spec.harmonics])
  oscillator.setPeriodicWave(context.createPeriodicWave(new Float32Array(imaginary.length), imaginary))

  const shaper = context.createWaveShaper()
  shaper.curve = distortionCurve(spec.drive)
  shaper.oversample = '2x'

  const highpass = context.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 80
  const resonance = context.createBiquadFilter()
  resonance.type = 'peaking'
  resonance.frequency.value = spec.resonanceHz
  resonance.gain.value = 9
  const lowpass = context.createBiquadFilter()
  lowpass.type = 'lowpass'

  const level = context.createGain()
  level.gain.value = 0.3
  const output = context.createGain()
  oscillator.connect(shaper).connect(highpass).connect(resonance).connect(lowpass).connect(level).connect(output)
  oscillator.start()

  return {
    name: spec.name,
    output,
    update(rpm, throttle, time) {
      // Vågen börjar en oktav under tändningsfrekvensen för att få med motorns "grovhet".
      const hz = spec.idleHz + (spec.redlineHz - spec.idleHz) * rpm
      const cutoff = throttle ? spec.closedCutoff + (spec.openCutoff - spec.closedCutoff) * rpm : spec.closedCutoff
      oscillator.frequency.setTargetAtTime(hz / 2, time, SMOOTHING)
      lowpass.frequency.setTargetAtTime(cutoff, time, SMOOTHING)
    },
  }
}

function createRecordedVoice(context: BaseAudioContext): EngineVoice {
  const MIN_RATE = 1
  const MAX_RATE = 3.4
  const output = context.createGain()
  let source: AudioBufferSourceNode | undefined
  loadLoop(context, 'engine-loop.wav', output)
    .then((loaded) => (source = loaded))
    .catch((error) => console.error('Kunde inte ladda motorljudet', error))

  return {
    name: 'inspelad',
    output,
    update(rpm, _throttle, time) {
      source?.playbackRate.setTargetAtTime(MIN_RATE + (MAX_RATE - MIN_RATE) * rpm, time, SMOOTHING)
    },
  }
}

export function createEngineVoices(context: BaseAudioContext): EngineVoice[] {
  return [createSynthVoice(context, V10), createSynthVoice(context, V8), createRecordedVoice(context)]
}
