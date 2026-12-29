// Det som ger motorljudet kropp: bas, mättnad, ett kort eko och knallar i avgasröret.
import { ENGINE_FX } from './config.ts'
import { popPlan, popSamples } from './soundModel.ts'

export interface EngineFx {
  input: AudioNode
  /**
   * Några knallar, till exempel när gasen släpps. `hz` är motorns tändfrekvens, som de följer.
   * Svarar med hur länge de håller på, i sekunder.
   */
  pops(count: number, hz: number): number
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
export function createEngineFx(context: BaseAudioContext, output: AudioNode, popOutput: AudioNode): EngineFx {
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

  // Några olika smällar räknas fram i förväg, så att de inte låter likadant varje gång.
  const bangs = Array.from({ length: ENGINE_FX.popVariants }, () => {
    const samples = popSamples(context.sampleRate)
    const buffer = context.createBuffer(1, samples.length, context.sampleRate)
    buffer.copyToChannel(samples, 0)
    return buffer
  })

  /** En smäll. De svagare är också något ljusare och kortare. */
  function pop(time: number, strength: number): void {
    const bang = context.createBufferSource()
    bang.buffer = bangs[Math.floor(Math.random() * bangs.length)]
    bang.playbackRate.value = 1 + (1 - strength) * ENGINE_FX.popPitchSpread
    const gain = context.createGain()
    gain.gain.value = ENGINE_FX.popVolume * strength
    bang.connect(gain).connect(popBus)
    bang.start(time)
  }

  return {
    input,
    pops(count, hz) {
      const plan = popPlan(count, hz)
      for (const { time, strength } of plan) pop(context.currentTime + time, strength)
      return plan[plan.length - 1].time + 0.1
    },
  }
}
