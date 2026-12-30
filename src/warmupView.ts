// Mätarna under däckvärmningen.
import { type Warmup, warmupAdvice } from './warmup.ts'

export function createWarmupView(element: HTMLElement): (warmup: Warmup) => void {
  const bar = (axle: string): HTMLElement => element.querySelector<HTMLElement>(`[data-axle="${axle}"] i`)!
  const front = bar('front')
  const rear = bar('rear')
  const advice = (axle: string): HTMLElement => element.querySelector<HTMLElement>(`[data-axle="${axle}"] em`)!
  const frontAdvice = advice('front')
  const rearAdvice = advice('rear')
  const time = element.querySelector<HTMLElement>('#warmup-time')!
  return (warmup) => {
    element.hidden = !warmup.active()
    if (element.hidden) return
    front.style.left = `${warmup.front() * 100}%`
    rear.style.left = `${warmup.rear() * 100}%`
    const next = warmupAdvice(warmup.front(), warmup.rear())
    frontAdvice.textContent = next.front
    rearAdvice.textContent = next.rear
    time.textContent = warmup.secondsLeft().toFixed(1)
  }
}
