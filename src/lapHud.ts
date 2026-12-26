import { formatTime } from './formatTime.ts'
import type { LapEvent, LapState } from './lapTimer.ts'

const MESSAGE_SECONDS = 2.5

const MESSAGES: Partial<Record<Exclude<LapEvent, null>, string>> = {
  record: 'Nytt rekord!',
  invalid: 'Missad kontroll, varvet räknas inte',
}

export interface LapHud {
  show(event: LapEvent): void
  update(state: Readonly<LapState>, checkpoints: number, dt: number): void
}

export function createLapHud(): LapHud {
  const element = (id: string): HTMLElement => document.getElementById(id)!
  const current = element('lap-current')
  const last = element('lap-last')
  const best = element('lap-best')
  const status = element('lap-status')
  let message = ''
  let remaining = 0

  return {
    show(event) {
      const text = event && MESSAGES[event]
      if (text) {
        message = text
        remaining = MESSAGE_SECONDS
      }
    },
    update(state, checkpoints, dt) {
      remaining -= dt
      current.textContent = formatTime(state.current)
      last.textContent = formatTime(state.last)
      best.textContent = formatTime(state.best)
      if (remaining > 0) status.textContent = message
      else if (!state.running) status.textContent = 'Kör över startlinjen'
      else status.textContent = `Kontroll ${state.passed}/${checkpoints}`
    },
  }
}
