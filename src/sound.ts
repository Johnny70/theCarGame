import { CAR, ENGINE_FX, SOUND } from './config.ts'
import type { EngineState } from './drivetrain.ts'
import { createEngineFx } from './engineFx.ts'
import { createEngineVoices } from './engines.ts'
import { loadLoop } from './loadLoop.ts'
import { skidAmount } from './soundModel.ts'

export interface SoundState {
  speed: number
  slip: number
  throttle: boolean
  engine: EngineState
}

export interface Sound {
  update(state: SoundState): void
  toggleMute(): void
  nextEngine(): void
  /** Kort ton, används till nedräkningen. */
  beep(frequency: number, seconds: number): void
  /** En dov smäll till explosionen. */
  boom(): void
}

const SMOOTHING = 0.05 // sekunder; döljer hack mellan bildrutorna

function createGraph(context: AudioContext) {
  const master = context.createGain()
  // Begränsaren hindrar att motor, musik och smällar överstyr tillsammans.
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -8
  limiter.ratio.value = 12
  master.connect(limiter).connect(context.destination)

  function createChannel(): GainNode {
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(master)
    return gain
  }

  const engine = createChannel()
  const skid = createChannel()
  const wind = createChannel()

  // Vinden är filtrerat brus och behöver ingen ljudfil.
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const noise = context.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  const windFilter = context.createBiquadFilter()
  windFilter.type = 'lowpass'
  windFilter.frequency.value = 500
  noise.connect(windFilter).connect(wind)
  noise.start()

  const graph = {
    noiseBuffer: buffer,
    master,
    engine,
    skid,
    wind,
    voices: createEngineVoices(context),
  }
  const fx = createEngineFx(context, engine, buffer)
  for (const voice of graph.voices) voice.output.connect(fx.input)

  loadLoop(context, 'skid.ogg', skid).catch((error) => console.error('Kunde inte ladda däckljudet', error))

  return { ...graph, fx }
}

/**
 * Ljudfilerna finns i public/audio. Webbläsaren tillåter ljud först efter en tangent-
 * eller musnedtryckning, så ljudet startar vid den första.
 */
export function createSound(
  onMuteChange: (muted: boolean) => void,
  onEngineChange: (name: string) => void,
): Sound {
  let selected = 0
  let context: AudioContext | undefined
  let graph: ReturnType<typeof createGraph> | undefined
  let muted = false
  let hadThrottle = false
  let lastGear = 0

  const start = (): void => {
    if (!context) {
      context = new AudioContext()
      graph = createGraph(context)
      graph.master.gain.value = muted ? 0 : SOUND.volume
    }
    if (context.state === 'suspended' && !document.hidden) {
      context.resume().catch((error) => console.error('Kunde inte starta ljudet', error))
    }
  }
  addEventListener('keydown', start)
  addEventListener('pointerdown', start)

  // Tyst när fliken inte syns.
  document.addEventListener('visibilitychange', () => {
    if (!context) return
    const change = document.hidden ? context.suspend() : context.resume()
    change.catch((error) => console.error('Kunde inte pausa eller återuppta ljudet', error))
  })

  function update({ speed, slip, throttle, engine }: SoundState): void {
    if (!context || !graph) return
    const now = context.currentTime
    const set = (param: AudioParam, value: number) => param.setTargetAtTime(value, now, SMOOTHING)

    graph.voices.forEach((voice, i) => {
      set(voice.output.gain, i === selected ? 1 : 0)
      voice.update(engine, throttle, now)
    })
    const engineVolume = throttle ? SOUND.engineVolume : SOUND.engineCoastVolume
    set(graph.engine.gain, engine.running ? engineVolume : 0)

    const gear = Number(engine.gear) || 0
    if (engine.running && engine.rpm >= ENGINE_FX.popMinRpm) {
      if (hadThrottle && !throttle) graph.fx.pops(3 + Math.round(engine.rpm * 4))
      else if (throttle && gear > lastGear && lastGear > 0) graph.fx.pops(1)
    }
    hadThrottle = throttle
    lastGear = gear
    set(graph.skid.gain, skidAmount(slip) * SOUND.skidVolume)
    set(graph.wind.gain, Math.min(Math.abs(speed) / CAR.topSpeed, 1) ** 2 * SOUND.windVolume)
  }

  function toggleMute(): void {
    muted = !muted
    if (graph) graph.master.gain.value = muted ? 0 : SOUND.volume
    onMuteChange(muted)
  }

  function nextEngine(): void {
    if (!graph) return
    selected = (selected + 1) % graph.voices.length
    onEngineChange(graph.voices[selected].name)
  }

  function beep(frequency: number, seconds: number): void {
    if (!context || !graph) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.4, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds)
    oscillator.connect(gain).connect(graph.master)
    oscillator.start()
    oscillator.stop(context.currentTime + seconds)
  }

  function boom(): void {
    if (!context || !graph) return
    const source = context.createBufferSource()
    source.buffer = graph.noiseBuffer
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1200, context.currentTime)
    filter.frequency.exponentialRampToValueAtTime(80, context.currentTime + 1.2)
    const gain = context.createGain()
    gain.gain.setValueAtTime(1.6, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 1.4)
    source.connect(filter).connect(gain).connect(graph.master)
    source.start()
    source.stop(context.currentTime + 1.5)
  }

  return { update, toggleMute, nextEngine, beep, boom }
}
