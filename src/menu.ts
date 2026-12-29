import { formatTime } from './formatTime.ts'
import { medalFor, medalList } from './medals.ts'
import { type Direction, nextButton } from './menuNav.ts'
import { type TrackDef, TRACKS } from './tracks.ts'

export interface MenuActions {
  start(): void
  resume(): void
  toggleSound(): void
  toggleMusic(): void
  nextPicture(): void
  toggleStatic(): void
  nextCar(): void
  warmTyres(): void
  nextDriftStyle(): void
  selectTrack(id: string): void
}

export interface Menu {
  isOpen(): boolean
  /** canResume visar "Fortsätt" när ett lopp är pausat. */
  open(best: number | null, canResume: boolean): void
  close(): void
  /** Visar en annan bana som vald. */
  setTrack(next: TrackDef): void
  /** Flyttar markeringen, för handkontrollen. */
  move(direction: Direction): void
  /** Trycker på den markerade knappen. */
  select(): void
}

export function createMenu(initial: TrackDef, actions: MenuActions): Menu {
  let track = initial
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
  onClick('menu-picture', actions.nextPicture)
  onClick('menu-static', actions.toggleStatic)
  onClick('menu-car', actions.nextCar)
  onClick('menu-tyres', actions.warmTyres)
  onClick('menu-drift', actions.nextDriftStyle)

  element('menu-tracks').replaceChildren(
    ...TRACKS.map((other) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = other.name
      button.addEventListener('click', () => {
        if (other.id !== track.id) actions.selectTrack(other.id)
      })
      return button
    }),
  )
  function showTrack(): void {
    const trackButtons = element('menu-tracks').querySelectorAll('button')
    TRACKS.forEach((other, i) => trackButtons[i].setAttribute('aria-pressed', String(other.id === track.id)))
    element('menu-kind').textContent =
      track.laps === null ? 'Sträcka, start till mål' : `Varvbana, ${track.laps} varv`
    element('menu-credit').hidden = !track.route
  }
  showTrack()

  const buttons = (): HTMLButtonElement[] =>
    [...menu.querySelectorAll('button')].filter((button) => !button.hidden)
  // Ett klick utanför menyn tar bort markeringen. Då används den senast markerade knappen.
  let last: HTMLButtonElement | null = null
  menu.addEventListener('focusin', (event) => {
    if (event.target instanceof HTMLButtonElement) last = event.target
  })
  const current = (): HTMLButtonElement => {
    const all = buttons()
    const active = document.activeElement as HTMLButtonElement
    if (all.includes(active)) return active
    return last && all.includes(last) ? last : (start as HTMLButtonElement)
  }

  return {
    setTrack(next) {
      track = next
      showTrack()
    },
    move(direction) {
      const all = buttons()
      const from = current()
      // Utan synlig markering visas den först, så att man ser varifrån man går.
      if (document.activeElement !== from) return from.focus()
      const boxes = all.map((button) => {
        const box = button.getBoundingClientRect()
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      })
      all[nextButton(boxes, all.indexOf(from), direction)].focus()
    },
    select() {
      const button = current()
      button.focus()
      button.click()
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
