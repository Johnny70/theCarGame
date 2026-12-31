import { formatDelta, formatTime } from './formatTime.ts'
import { medalFor, medalList } from './medals.ts'
import type { RaceEvent, RaceState } from './race.ts'
import type { StartResult } from './startBoost.ts'
import type { TrackDef } from './tracks.ts'

const MESSAGE_SECONDS = 2
const GO_SECONDS = 0.8
const FASTER = '#30d158'
const SLOWER = '#ff6b61'

export interface RaceHud {
  showStart(result: StartResult): void
  show(event: RaceEvent, state: Readonly<RaceState>): void
  update(state: Readonly<RaceState>, dt: number): void
  /** Visar en kort varning mitt i bilden. */
  warn(text: string): void
}

export function createRaceHud(track: TrackDef): RaceHud {
  const element = (id: string): HTMLElement => document.getElementById(id)!
  const time = element('race-time')
  const lap = element('race-lap')
  const best = element('race-best')
  const target = element('race-target')
  const rival = element('race-rival')
  const banner = element('banner')
  const result = element('result')
  let message = ''
  let color = ''
  let remaining = 0

  function flash(text: string, textColor: string, seconds = MESSAGE_SECONDS): void {
    message = text
    color = textColor
    remaining = seconds
  }

  function showResult(state: Readonly<RaceState>): void {
    const medal = medalFor(track, state.time)
    element('result-medal').textContent = medal ? `${medal.name}medalj` : 'Ingen medalj den här gången'
    element('result-medal').style.color = medal?.color ?? '#fff'
    element('result-time').textContent = formatTime(state.time)
    element('result-record').textContent =
      state.record || !state.best
        ? 'Nytt rekord!'
        : `${formatDelta(state.time - state.best.time)} mot rekordet`
    element('result-rival').textContent = state.rival
      ? `${formatDelta(state.time - state.rival.run.time)} mot ${state.rival.name}`
      : ''
  }

  return {
    warn: (text) => flash(text, SLOWER),
    showStart(result) {
      if (result.jumped) return flash('Tjuvstart! Ingen boost', SLOWER)
      const percent = Math.round(result.boost * 100)
      const text = `Reaktion ${result.reaction.toFixed(2)} s · boost ${percent} %`
      flash(text, percent > 0 ? FASTER : '#fff')
    },
    show(event, state) {
      if (event === 'go') flash('KÖR!', FASTER, GO_SECONDS)
      else if (event === 'missed') flash('Missad kontroll, kör om varvet', SLOWER)
      else if (event === 'split' && state.delta !== null) {
        flash(formatDelta(state.delta), state.delta < 0 ? FASTER : SLOWER)
      } else if (event === 'finished') {
        remaining = 0
        showResult(state)
      }
    },
    update(state, dt) {
      remaining -= dt
      time.textContent = formatTime(state.time)
      lap.textContent = `${state.lap}/${state.laps}`
      best.textContent = formatTime(state.best?.time ?? null)

      rival.textContent = state.rival ? `${state.rival.name} ${formatTime(state.rival.run.time)}` : ''
      rival.hidden = rival.previousElementSibling!.toggleAttribute('hidden', !state.rival)

      // Nästa medalj att jaga: den sämsta som rekordet ännu inte klarar.
      const goal = medalList(track).reverse().find((m) => !state.best || state.best.time > m.time)
      target.textContent = goal ? `${goal.name} ${formatTime(goal.time)}` : 'Alla medaljer tagna'
      target.style.color = goal?.color ?? FASTER

      if (state.phase === 'countdown') {
        banner.textContent = String(Math.ceil(state.countdown))
        banner.style.color = '#fff'
      } else {
        banner.textContent = remaining > 0 ? message : ''
        banner.style.color = color
      }
      banner.classList.toggle('small', state.phase !== 'countdown' && message !== 'KÖR!')
      result.hidden = state.phase !== 'finished'
    },
  }
}
