// Mätaren för driftskjutsen. Syns bara när den laddas eller ger skjuts.
import { SPARKS } from './config.ts'

export function createDriftMeter(element: HTMLElement): (charge: number, boosting: boolean, level?: number) => void {
  const fill = element.querySelector<HTMLElement>('span')!
  return (charge, boosting, level = 0) => {
    fill.style.background = level > 0 ? `#${SPARKS.colors[level - 1].toString(16).padStart(6, '0')}` : ''
    element.hidden = charge === 0 && !boosting
    element.classList.toggle('full', charge === 1)
    element.classList.toggle('boosting', boosting)
    fill.style.width = `${(boosting ? 1 : charge) * 100}%`
  }
}
