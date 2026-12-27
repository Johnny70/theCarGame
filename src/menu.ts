import { formatTime } from './formatTime.ts'
import { medalFor, medalList } from './medals.ts'
import { type TrackDef, TRACKS } from './tracks.ts'

export interface MenuActions {
  start(): void
  resume(): void
  toggleSound(): void
  toggleMusic(): void
  nextEngine(): void
  nextCar(): void
  selectTrack(id: string): void
}

export interface Menu {
  isOpen(): boolean
  /** canResume visar "Fortsätt" när ett lopp är pausat. */
  open(best: number | null, canResume: boolean): void
  close(): void
  /** Flyttar markeringen, för handkontrollen. */
  move(step: 1 | -1): void
  /** Trycker på den markerade knappen. */
  select(): void
}

export function createMenu(track: TrackDef, actions: MenuActions): Menu {
  const element = (id: string): HTMLElement => document.getElementById(id)!
  const menu = element('menu')
  const resume = element('menu-resume')
  const start = element('menu-start')

  const onClick = (id: string, action: () => void): void => {
    element(id).addEventListener('click', (event) => {
      action()
      // Annars kan mellanslag eller Enter trycka på knappen igen under körningen.
      if (!menu.hidden) return
      ;(event.currentTarget as HTMLElement).blur()
    })
  }
  onClick('menu-resume', actions.resume)
  onClick('menu-start', actions.start)
  onClick('menu-sound', actions.toggleSound)
  onClick('menu-music', actions.toggleMusic)
  onClick('menu-engine', actions.nextEngine)
  onClick('menu-car', actions.nextCar)

  element('menu-tracks').replaceChildren(
    ...TRACKS.map((other) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = other.name
      button.setAttribute('aria-pressed', String(other.id === track.id))
      button.addEventListener('click', () => {
        if (other.id !== track.id) actions.selectTrack(other.id)
      })
      return button
    }),
  )
  element('menu-kind').textContent =
    track.laps === null ? 'Sträcka, start till mål' : `Varvbana, ${track.laps} varv`
  element('menu-credit').hidden = !track.route

  const buttons = (): HTMLButtonElement[] =>
    [...menu.querySelectorAll('button')].filter((button) => !button.hidden)
  const focused = (): number => buttons().indexOf(document.activeElement as HTMLButtonElement)

  return {
    move(step) {
      const all = buttons()
      const from = focused()
      all[from < 0 ? all.indexOf(start as HTMLButtonElement) : (from + step + all.length) % all.length].focus()
    },
    select() {
      buttons()[focused()]?.click()
    },
    isOpen: () => !menu.hidden,
    open(best, canResume) {
      menu.hidden = false
      resume.hidden = !canResume
      start.textContent = canResume ? 'Börja om' : 'Kör'
      const medal = best === null ? null : medalFor(track, best)
      element('menu-best').textContent = best === null ? 'Inget rekord än' : `Rekord ${formatTime(best)}`
      element('menu-medals').replaceChildren(
        ...medalList(track).map(({ name, color, time }) => {
          const item = document.createElement('li')
          const taken = medal !== null && best !== null && best <= time
          item.textContent = `${taken ? '★' : '☆'} ${name} ${formatTime(time)}`
          item.style.color = color
          return item
        }),
      )
      ;(canResume ? resume : start).focus()
    },
    close() {
      menu.hidden = true
    },
  }
}
