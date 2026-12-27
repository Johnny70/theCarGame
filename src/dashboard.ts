// Instrumentbrädan runt varvräknaren: växlingsljus, mätare, pedaler, ratt, varningslampor,
// G-mätare, bandspelaren och strömbrytarna.
import { DASHBOARD } from './config.ts'
import { coldGauges, type Gauges, stepGauges } from './gauges.ts'

export interface DashState {
  rpm: number // 0–1
  running: boolean
  speed: number // m/s
  throttle: number // 0–1
  brake: number // 0–1
  steer: number // -1 till 1, positivt åt vänster
  airborne: boolean
  sliding: boolean
  popping: boolean
  music: boolean
  muted: boolean
  pops: boolean
  warmTyres: boolean // däcken har extra grepp
  sideways: number // m/s², positivt åt vänster
  forwards: number // m/s²
}

export interface DashActions {
  sound(): void
  music(): void
  pops(): void
  restart(): void
  menu(): void
}

/** Antal tända växlingsljus för ett visst varvtal. */
export function shiftLights(rpm: number): number {
  const part = (rpm - DASHBOARD.lightsFrom) / (DASHBOARD.lightsFull - DASHBOARD.lightsFrom)
  return Math.round(Math.min(Math.max(part, 0), 1) * DASHBOARD.lights)
}

export function createDashboard(root: HTMLElement, actions: DashActions): (state: DashState, dt: number) => void {
  const find = <T extends Element>(selector: string): T => root.querySelector<T>(selector)!
  const strip = find<HTMLElement>('#shift-lights')
  const lights = Array.from({ length: DASHBOARD.lights }, () => strip.appendChild(document.createElement('i')))
  const lamps = ['sladd', 'luft', 'small', 'fika', 'bensin', 'varm', 'dack'].map((name) => find<HTMLElement>(`[data-lamp="${name}"]`))
  const needles = (['water', 'oil', 'pressure', 'fuel'] as const).map((name) => [name, find<HTMLElement>(`[data-gauge="${name}"] i`)] as const)
  const gas = find<HTMLElement>('#pedal-gas b')
  const brake = find<HTMLElement>('#pedal-brake b')
  const wheel = find<HTMLElement>('#wheel')
  const dot = find<HTMLElement>('#g-dot')
  const tape = find<HTMLElement>('#cassette')
  const switches = (['sound', 'music', 'pops', 'restart', 'menu'] as const).map((name) => {
    const button = find<HTMLButtonElement>(`[data-switch="${name}"]`)
    // Får inte ta fokus, annars trycker mellanslag på knappen i stället för att dra handbromsen.
    button.addEventListener('mousedown', (event) => event.preventDefault())
    button.addEventListener('click', () => {
      button.blur()
      actions[name]()
    })
    return button
  })
  let gauges: Gauges = coldGauges()
  let shown = { x: 0, y: 0 }

  return (state, dt) => {
    const lit = state.running ? shiftLights(state.rpm) : 0
    lights.forEach((light, i) => light.classList.toggle('lit', i < lit))
    strip.classList.toggle('flash', state.airborne && state.running)

    gauges = stepGauges(gauges, state.rpm, state.running, Math.abs(state.speed), state.throttle, dt)
    for (const [name, needle] of needles) needle.style.transform = `rotate(${(gauges[name] - 0.5) * DASHBOARD.needleSweep}deg)`

    const on = [state.sliding, state.airborne, state.popping, !state.running, gauges.fuel < 0.15, gauges.water > 0.75, state.warmTyres]
    lamps.forEach((lamp, i) => lamp.classList.toggle('lit', on[i]))

    gas.style.height = `${state.throttle * 100}%`
    brake.style.height = `${state.brake * 100}%`
    wheel.style.transform = `rotate(${-state.steer * DASHBOARD.wheelTurn}deg)`

    // Pricken visar åt vilket håll man trycks: utåt i kurvan, bakåt vid gas.
    const follow = 1 - Math.exp(-12 * dt)
    const clamp = (g: number): number => Math.min(Math.max(g / DASHBOARD.fullG, -1), 1)
    shown = { x: shown.x + (clamp(state.sideways / 9.81) - shown.x) * follow, y: shown.y + (clamp(state.forwards / 9.81) - shown.y) * follow }
    dot.style.transform = `translate(${shown.x * 22}px, ${shown.y * 22}px)`

    tape.classList.toggle('playing', state.music)
    const pressed = [!state.muted, state.music, state.pops, false, false]
    switches.forEach((button, i) => button.classList.toggle('on', pressed[i]))
  }
}
