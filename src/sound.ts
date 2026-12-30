import { CAR, type EngineId, ENGINE_FX, SOUND } from './config.ts'
import type { EngineState } from './drivetrain.ts'
import { createEngineFx } from './engineFx.ts'
import { createEngineVoices } from './engines.ts'
import { loadLoop } from './loadLoop.ts'
import { firingHz, popCount, skidAmount } from './soundModel.ts'

export interface SoundState {
  speed: number
  slip: number
  throttle: boolean
  engine: EngineState
}

export interface Sound {
  update(state: SoundState): void
  toggleMute(): void
  setEngine(id: EngineId): void
  /** Kort ton, används till nedräkningen. */
  beep(frequency: number, seconds: number): void
  /** En dov smäll till explosionen. */
  boom(): void
  /** Sant medan eftertändningarna smäller. */
  popping(): boolean
  togglePops(): void
  popsEnabled(): boolean
  muted(): boolean
  /** Sant tills webbläsaren släppt fram ljudet. */
  blocked(): boolean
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
  const fx = createEngineFx(context, engine, master)
  for (const voice of graph.voices) voice.output.connect(voice.dry ? engine : fx.input)

  loadLoop(context, 'skid.ogg', skid).catch((error) => console.error('Kunde inte ladda däckljudet', error))

  return { ...graph, fx }
}

/**
 * Ljudfilerna finns i public/audio. Utan särskilt tillstånd släpper webbläsaren fram ljud
 * först efter en tangent- eller musnedtryckning; knappar på en handkontroll räknas inte.
 */
const MUTE_KEY = 'theCarGame.sound'

function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'off'
  } catch (error) {
    console.warn('Kunde inte läsa ljudvalet', error)
    return false
  }
}

export function createSound(
  onMuteChange: (muted: boolean) => void,
  initialEngine: EngineId,
): Sound {
  let selected = initialEngine
  let context: AudioContext | undefined
  let graph: ReturnType<typeof createGraph> | undefined
  let muted = loadMuted()
  let before = { throttle: false, gear: 0 }
  let popsOn = true
  let duckUntil = 0 // motorn dämpas medan det smäller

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
  addEventListener('pointerup', start) // på pekskärm räknas trycket först när fingret lyfts
  start() // lyckas direkt om webbläsaren alltid får spela ljud för sidan, annars vid första klicket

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

    graph.voices.forEach((voice) => {
      set(voice.output.gain, voice.select(selected))
      voice.update(engine, throttle, now)
    })
    const pedals = { throttle, gear: Number(engine.gear) || 0 }
    const pops = engine.running && popsOn ? popCount(before, pedals, engine.rpm) : 0
    if (pops) duckUntil = now + graph.fx.pops(pops, firingHz(engine.rpm))
    before = pedals
    const engineVolume = throttle ? SOUND.engineVolume : SOUND.engineCoastVolume
    const duck = now < duckUntil && !throttle ? ENGINE_FX.popDuck : 1
    set(graph.engine.gain, engine.running ? engineVolume * duck : 0)

    set(graph.skid.gain, skidAmount(slip) * SOUND.skidVolume)
    set(graph.wind.gain, Math.min(Math.abs(speed) / CAR.topSpeed, 1) ** 2 * SOUND.windVolume)
  }

  function toggleMute(): void {
    muted = !muted
    if (graph) graph.master.gain.value = muted ? 0 : SOUND.volume
    try {
      localStorage.setItem(MUTE_KEY, muted ? 'off' : 'on')
    } catch (error) {
      console.warn('Kunde inte spara ljudvalet', error)
    }
    onMuteChange(muted)
  }

  function setEngine(id: EngineId): void {
    selected = id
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

  const blocked = (): boolean => context?.state !== 'running'

  const popping = (): boolean => !!context && context.currentTime < duckUntil

  const togglePops = (): void => {
    popsOn = !popsOn
  }

  onMuteChange(muted) // visar det sparade valet

  return { update, togglePops, popsEnabled: () => popsOn, muted: () => muted, popping, toggleMute, setEngine, beep, boom, blocked }
}
