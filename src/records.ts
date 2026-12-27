import { parseRun, type Run } from './ghost.ts'

// Byt banans id när den eller reglerna ändras, gamla tider gäller inte då.
const key = (track: string): string => `theCarGame.run2.${track}`

export function loadRun(track: string): Run | null {
  try {
    return parseRun(localStorage.getItem(key(track)))
  } catch (error) {
    console.warn('Kunde inte läsa sparat rekord', error)
    return null
  }
}

export function saveRun(track: string, run: Run): void {
  try {
    localStorage.setItem(key(track), JSON.stringify(run))
  } catch (error) {
    console.warn('Kunde inte spara rekordet', error)
  }
}
