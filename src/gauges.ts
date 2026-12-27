// Mätarna på brädan. Påhittade men trovärdiga: värdena följer hur man kör.
import { GAUGES } from './config.ts'

export interface Gauges {
  water: number // alla 0–1
  oil: number
  pressure: number
  fuel: number
}

export const coldGauges = (): Gauges => ({ water: GAUGES.cold, oil: GAUGES.cold, pressure: 0, fuel: 1 })

export function stepGauges(now: Gauges, rpm: number, running: boolean, speed: number, throttle: number, dt: number): Gauges {
  const towards = (from: number, to: number, seconds: number): number => from + (to - from) * (1 - Math.exp(-dt / seconds))
  // Motorn värmer, fartvinden kyler.
  const heat = running ? GAUGES.cold + rpm * 0.75 - Math.min(speed / GAUGES.coolingSpeed, 1) * 0.2 : GAUGES.cold
  return {
    water: towards(now.water, heat, GAUGES.waterSeconds),
    oil: towards(now.oil, heat, GAUGES.oilSeconds),
    pressure: towards(now.pressure, running ? 0.25 + rpm * 0.7 : 0, 0.3),
    fuel: Math.max(now.fuel - (throttle * dt) / GAUGES.tankSeconds, 0),
  }
}
