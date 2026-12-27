// Sparar labbets två uppsättningar (A och B) och namngivna profiler.
import { clean, type Values } from './params.ts'

export type Slot = 'A' | 'B'

export interface Lab {
  active: Slot
  A: Values
  B: Values
  profiles: Record<string, Values>
}

export const emptyLab = (): Lab => ({ active: 'A', A: {}, B: {}, profiles: {} })

export function parseLab(text: string | null): Lab {
  if (!text) return emptyLab()
  let data: Partial<Lab>
  try {
    data = JSON.parse(text) ?? {}
  } catch (error) {
    console.warn('Sparade labbvärden är trasiga och ignoreras', error)
    return emptyLab()
  }
  const profiles = Object.entries(data.profiles ?? {}).map(([name, values]) => [name, clean(values)])
  return {
    active: data.active === 'B' ? 'B' : 'A',
    A: clean(data.A),
    B: clean(data.B),
    profiles: Object.fromEntries(profiles),
  }
}
