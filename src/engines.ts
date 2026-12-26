// Motorljudet: simulerade slingor vid fasta varvtal, med och utan gas, som tonas
// över i varandra. Hur de görs står i tools/engine-audio/README.md.
import { ENGINE_SOUND, ENGINE_SOUNDS } from './config.ts'
import type { EngineState } from './drivetrain.ts'
import { loadLoop } from './loadLoop.ts'
import { loopWeights, realRpm } from './soundModel.ts'

export interface EngineVoice {
  name: string
  output: GainNode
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

function createVoice(context: AudioContext, spec: (typeof ENGINE_SOUNDS)[number]): EngineVoice {
  const output = context.createGain()
  let points: Point[] = []
  let gear = ''
  let cutUntil = 0

  async function layer(file: string): Promise<Layer> {
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(output)
    const source = await loadLoop(context, `engine/${spec.folder}/${file}.wav`, gain)
    return { source, gain }
  }

  async function load(): Promise<Point[]> {
    const idle = layer('idle').then((on) => ({ rpm: spec.idleRpm, on, off: null }))
    const rest = ENGINE_SOUND.points.map(async (rpm) => {
      const [on, off] = await Promise.all([layer(`on-${rpm}`), layer(`off-${rpm}`)])
      return { rpm, on, off }
    })
    return Promise.all([idle, ...rest])
  }

  load()
    .then((loaded) => (points = loaded))
    .catch((error) => console.error(`Kunde inte ladda motorljudet ${spec.name}`, error))

  return {
    name: spec.name,
    output,
    update(engine, throttle, time) {
      // Ett kort avbrott i gasen vid uppväxling ger rycket.
      if (throttle && Number(engine.gear) > Number(gear) && Number(gear) > 0) cutUntil = time + ENGINE_SOUND.shiftCut
      gear = engine.gear
      if (points.length === 0) return

      const load = throttle && time >= cutUntil ? 1 : 0
      const rpm = realRpm(engine.rpm, spec.idleRpm)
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

export function createEngineVoices(context: AudioContext): EngineVoice[] {
  return ENGINE_SOUNDS.map((spec) => createVoice(context, spec))
}
