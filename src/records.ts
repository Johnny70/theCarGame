import { parseRun, type Run } from './ghost.ts'

// Byt namn när banan eller reglerna ändras, gamla tider gäller inte då.
const KEY = 'theCarGame.run.oval3'

export function loadRun(): Run | null {
  try {
    return parseRun(localStorage.getItem(KEY))
  } catch (error) {
    console.warn('Kunde inte läsa sparat rekord', error)
    return null
  }
}

export function saveRun(run: Run): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(run))
  } catch (error) {
    console.warn('Kunde inte spara rekordet', error)
  }
}
