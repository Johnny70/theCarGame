// Det som ger motorljudet kropp: bas, mättnad, ett kort eko och knallar i avgasröret.
import { ENGINE_FX } from './config.ts'

export interface EngineFx {
  input: AudioNode
  /** Några knallar, till exempel när gasen släpps på höga varv. */
  pops(count: number): void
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

export function createEngineFx(context: BaseAudioContext, output: AudioNode, noise: AudioBuffer): EngineFx {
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

  function pop(time: number): void {
    const source = context.createBufferSource()
    source.buffer = noise
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 300 + Math.random() * 900
    filter.Q.value = 1.2
    const gain = context.createGain()
    gain.gain.setValueAtTime(ENGINE_FX.popVolume * (0.5 + Math.random()), time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07)
    source.connect(filter).connect(gain).connect(input)
    source.start(time, Math.random())
    source.stop(time + 0.08)
  }

  return {
    input,
    pops(count) {
      let time = context.currentTime
      for (let i = 0; i < count; i++) {
        time += 0.03 + Math.random() * 0.11
        pop(time)
      }
    },
  }
}
