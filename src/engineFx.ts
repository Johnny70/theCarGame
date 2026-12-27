// Det som ger motorljudet kropp: bas, mättnad, ett kort eko och knallar i avgasröret.
import { ENGINE_FX } from './config.ts'

export interface EngineFx {
  input: AudioNode
  /** Några knallar, till exempel när gasen släpps. Svarar med hur länge de håller på, i sekunder. */
  pops(count: number): number
}

/** Kort, tonande brus som efterklangen räknas fram ur. */
function echoImpulse(context: BaseAudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate * ENGINE_FX.echoSeconds)
  const impulse = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel)
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
  }
  return impulse
}

/** Knallarna går förbi motorkanalen, så att de kan höras över motorn. */
export function createEngineFx(context: BaseAudioContext, output: AudioNode, noise: AudioBuffer, popOutput: AudioNode): EngineFx {
  const input = context.createGain()
  const bass = context.createBiquadFilter()
  bass.type = 'lowshelf'
  bass.frequency.value = ENGINE_FX.bassHz
  bass.gain.value = ENGINE_FX.bassGain
  const shaper = context.createWaveShaper()
  const scale = Math.tanh(ENGINE_FX.drive)
  shaper.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh(ENGINE_FX.drive * (i / 511.5 - 1)) / scale)
  shaper.oversample = '2x'
  const echo = context.createConvolver()
  echo.buffer = echoImpulse(context)
  const wet = context.createGain()
  wet.gain.value = ENGINE_FX.echoVolume

  input.connect(bass).connect(shaper).connect(output)
  shaper.connect(echo).connect(wet).connect(output)

  // Mjuk klippning: smällen blir skitig i stället för att spraka, hur hög den än är.
  const popBus = context.createWaveShaper()
  popBus.curve = Float32Array.from({ length: 1024 }, (_, i) => 0.75 * Math.tanh(3 * (i / 511.5 - 1)))
  popBus.connect(popOutput)
  popBus.connect(echo)

  /** En smäll: ett skarpt brusknäpp och under det ett slag som faller i ton. */
  function pop(time: number, strength: number): void {
    const crack = context.createBufferSource()
    crack.buffer = noise
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 500 + Math.random() * 1800
    filter.Q.value = 0.9
    const crackGain = context.createGain()
    crackGain.gain.setValueAtTime(ENGINE_FX.popVolume * strength * 2, time)
    crackGain.gain.exponentialRampToValueAtTime(0.001, time + 0.03 + Math.random() * 0.05)
    crack.connect(filter).connect(crackGain).connect(popBus)
    crack.start(time, Math.random())
    crack.stop(time + 0.1)

    const thump = context.createOscillator()
    thump.frequency.setValueAtTime(160, time)
    thump.frequency.exponentialRampToValueAtTime(45, time + 0.09)
    const thumpGain = context.createGain()
    thumpGain.gain.setValueAtTime(ENGINE_FX.popThump * strength, time)
    thumpGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11)
    thump.connect(thumpGain).connect(popBus)
    thump.start(time)
    thump.stop(time + 0.12)
  }

  return {
    input,
    pops(count) {
      let time = context.currentTime
      const start = time
      for (let i = 0; i < count; i++) {
        // Ojämna mellanrum och styrkor; första smällen är störst.
        time += i === 0 ? 0.02 : 0.025 + Math.random() ** 2 * 0.2
        pop(time, i === 0 ? 1 : 0.3 + Math.random() * 0.6)
      }
      return time - start + 0.1
    },
  }
}
