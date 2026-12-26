import { formatTime } from './formatTime.ts'
import { MEDAL_LIST, medalFor } from './medals.ts'

export interface MenuActions {
  start(): void
  resume(): void
  toggleSound(): void
  nextEngine(): void
}

export interface Menu {
  isOpen(): boolean
  /** canResume visar "Fortsätt" när ett lopp är pausat. */
  open(best: number | null, canResume: boolean): void
  close(): void
}

export function createMenu(actions: MenuActions): Menu {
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
  onClick('menu-engine', actions.nextEngine)

  return {
    isOpen: () => !menu.hidden,
    open(best, canResume) {
      menu.hidden = false
      resume.hidden = !canResume
      start.textContent = canResume ? 'Börja om' : 'Kör'
      const medal = best === null ? null : medalFor(best)
      element('menu-best').textContent = best === null ? 'Inget rekord än' : `Rekord ${formatTime(best)}`
      element('menu-medals').replaceChildren(
        ...MEDAL_LIST.map(({ name, color, time }) => {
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
