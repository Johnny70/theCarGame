// Mätaren för driftskjutsen. Syns bara när den laddas eller ger skjuts.
export function createDriftMeter(element: HTMLElement): (charge: number, boosting: boolean) => void {
  const fill = element.querySelector<HTMLElement>('span')!
  return (charge, boosting) => {
    element.hidden = charge === 0 && !boosting
    element.classList.toggle('full', charge === 1)
    element.classList.toggle('boosting', boosting)
    fill.style.width = `${(boosting ? 1 : charge) * 100}%`
  }
}
