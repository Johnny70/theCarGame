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
  /** Visar ett annat rekord utan att flytta markeringen. */
  setBest(best: number | null): void
  /** Flyttar markeringen, för handkontrollen. */
  move(direction: Direction): void
  /** Trycker på den markerade knappen. */
  select(): void
  /** Sätter markeringen på en viss knapp. */
  focus(button: HTMLElement): void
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

  const selector = element('menu-track')
  const step = (by: number): void => {
    const at = TRACKS.findIndex((other) => other.id === track.id)
    actions.selectTrack(TRACKS[(at + by + TRACKS.length) % TRACKS.length].id)
  }
  onClick('track-prev', () => step(-1))
  onClick('track-next', () => step(1))
  onClick('menu-track', () => step(1))
  function showTrack(): void {
    selector.textContent = track.name
    // Påhittade banor får en egen färg; de riktiga har en sträckning från kartan.
    selector.classList.toggle('made-up', !track.route)
    element('menu-kind').textContent =
      track.laps === null ? 'Sträcka, start till mål' : track.laps === 1 ? 'Varvbana, 1 varv' : `Varvbana, ${track.laps} varv`
    element('menu-credit').hidden = !track.route
  }
  showTrack()

  const buttons = (): HTMLButtonElement[] =>
    [...menu.querySelectorAll('button')].filter((button) => button.checkVisibility() && !button.hasAttribute('data-mouse'))
  // Menyn håller själv reda på vald knapp och ritar markeringen. Webbläsarens fokus räcker inte:
  // det syns inte när fönstret saknar fokus och försvinner vid ett klick utanför menyn.
  let last: HTMLButtonElement | null = null
  const mark = (button: HTMLButtonElement): void => {
    last?.classList.remove('chosen')
    button.classList.add('chosen')
    last = button
  }
  const choose = (button: HTMLButtonElement): void => {
    mark(button)
    button.focus()
  }
  menu.addEventListener('focusin', (event) => {
    if (event.target instanceof HTMLButtonElement && !event.target.hasAttribute('data-mouse')) mark(event.target)
  })
  const current = (): HTMLButtonElement => {
    const all = buttons()
    const active = document.activeElement as HTMLButtonElement
    if (all.includes(active)) return active
    if (last && all.includes(last)) return last
    return all.includes(start as HTMLButtonElement) ? (start as HTMLButtonElement) : all[0]
  }

  function showBest(best: number | null): void {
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
  }

  return {
    setBest: showBest,
    setTrack(next) {
      track = next
      showTrack()
    },
    move(direction) {
      const all = buttons()
      const from = current()
      // På banvalet byter vänster och höger bana i stället för att flytta markeringen.
      if (from === selector && (direction === 'left' || direction === 'right')) {
        choose(selector as HTMLButtonElement)
        return step(direction === 'left' ? -1 : 1)
      }
      const boxes = all.map((button) => {
        const box = button.getBoundingClientRect()
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      })
      choose(all[nextButton(boxes, all.indexOf(from), direction)])
    },
    focus: (button) => choose(button as HTMLButtonElement),
    select() {
      const button = current()
      choose(button)
      button.click()
    },
    isOpen: () => !menu.hidden,
    open(best, canResume) {
      menu.hidden = false
      resume.hidden = !canResume
      start.textContent = canResume ? 'Börja om' : 'Kör'
      showBest(best)
      // Står man på banvalet stannar man där, så att man kan bläddra vidare.
      if (last !== selector) choose((canResume ? resume : start) as HTMLButtonElement)
      else choose(last)
    },
    close() {
      menu.hidden = true
    },
  }
}
