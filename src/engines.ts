// Motorljudet. F1-bilarna: se roarCore.ts. Supersport: simulerade slingor vid fasta varvtal, med och utan gas, som tonas över
// i varandra. Hur filerna görs står i tools/engine-audio/README.md.
import { type EngineId, ENGINE_SOUND, ENGINE_SOUNDS, ROAR, ROAR_ENGINES } from './config.ts'
import type { EngineState } from './drivetrain.ts'
import { loadLoop } from './loadLoop.ts'
import roarWorkletUrl from './roarWorklet.ts?worker&url'
import { loopWeights, realRpm, revProgress } from './soundModel.ts'

export interface EngineVoice {
  output: GainNode
  /** Inspelat eller färdigblandat ljud spelas som det är, utan mättnad och bas. */
  dry: boolean
  /** Väljer motor och svarar med hur stark rösten ska vara, 0 om den inte har motorn. */
  select(id: EngineId): number
  update(engine: EngineState, throttle: boolean, time: number): void
}

interface Layer {
  source: AudioBufferSourceNode
  gain: GainNode
}

interface Point {
  rpm: number
  on: Layer
  off: Layer | null // tomgången har bara en slinga
}

const SMOOTHING = 0.02 // sekunder

/** Gasen som 0 eller 1, med ett kort avbrott vid uppväxling som ger rycket. */
function createShiftCut() {
  let gear = ''
  let cutUntil = 0
  return (engine: EngineState, throttle: boolean, time: number): number => {
    if (throttle && Number(engine.gear) > Number(gear) && Number(gear) > 0) cutUntil = time + ENGINE_SOUND.shiftCut
    gear = engine.gear
    return throttle && time >= cutUntil ? 1 : 0
  }
}

function createVoice(context: AudioContext, spec: (typeof ENGINE_SOUNDS)[number]): EngineVoice {
  const output = context.createGain()
  let points: Point[] = []
  const throttleLoad = createShiftCut()

  async function layer(file: string): Promise<Layer> {
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(output)
    const source = await loadLoop(context, `engine/${spec.id}/${file}.wav`, gain)
    return { source, gain }
  }

  async function load(): Promise<Point[]> {
    const idle = layer('idle').then((on) => ({ rpm: spec.idleRpm, on, off: null }))
    const rest = spec.points.map(async (rpm) => {
      const [on, off] = await Promise.all([layer(`on-${rpm}`), layer(`off-${rpm}`)])
      return { rpm, on, off }
    })
    return Promise.all([idle, ...rest])
  }

  load()
    .then((loaded) => (points = loaded))
    .catch((error) => console.error(`Kunde inte ladda motorljudet ${spec.id}`, error))

  return {
    dry: false,
    select: (id) => (id === spec.id ? spec.volume : 0),
    output,
    update(engine, throttle, time) {
      const load = throttleLoad(engine, throttle, time)
      if (points.length === 0) return

      const rpm = realRpm(engine.rpm, spec.idleRpm, spec.redlineRpm)
      const weights = loopWeights(
        points.map((point) => point.rpm),
        rpm,
      )
      points.forEach((point, i) => {
        const rate = rpm / point.rpm
        const set = (target: Layer, volume: number) => {
          target.gain.gain.setTargetAtTime(volume, time, SMOOTHING)
          target.source.playbackRate.setTargetAtTime(rate, time, SMOOTHING)
        }
        set(point.on, weights[i] * (point.off ? load : 1))
        if (point.off) set(point.off, weights[i] * (1 - load) * ENGINE_SOUND.offLoadGain)
      })
    },
  }
}

function createRoarVoice(context: AudioContext): EngineVoice {
  const output = context.createGain()
  const throttleLoad = createShiftCut()
  let node: AudioWorkletNode | null = null
  let pitch = 1
  let active = 0

  async function load(): Promise<void> {
    await context.audioWorklet.addModule(roarWorkletUrl)
    const loops = await Promise.all(
      ROAR.loops.map(async (rpm, i) => {
        const file = `${import.meta.env.BASE_URL}audio/engine/flat12/${i === 0 ? 'idle' : `on-${rpm}`}.wav`
        const response = await fetch(file)
        if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
        return { rpm, data: (await context.decodeAudioData(await response.arrayBuffer())).getChannelData(0) }
      }),
    )
    const roar = new AudioWorkletNode(context, 'roar', { numberOfInputs: 0, outputChannelCount: [1] })
    roar.port.postMessage(loops)
    roar.connect(output)
    node = roar
  }
  load().catch((error) => console.error('Kunde inte ladda F1-ljudet', error))

  return {
    output,
    dry: true,
    select(id) {
      const engine = ROAR_ENGINES.find((spec) => spec.id === id)
      active = engine ? 1 : 0
      pitch = engine?.pitch ?? pitch
      return engine ? ROAR.volume : 0
    },
    update(engine, throttle, time) {
      const load = throttleLoad(engine, throttle, time)
      if (!node) return
      const set = (name: string, value: number) => node!.parameters.get(name)!.setValueAtTime(value, time)
      set('rev', Math.min(revProgress(engine.rpm), 1))
      set('load', load)
      set('pitch', pitch)
      set('active', active)
    },
  }
}

export function createEngineVoices(context: AudioContext): EngineVoice[] {
  return [createRoarVoice(context), ...ENGINE_SOUNDS.map((spec) => createVoice(context, spec))]
}
