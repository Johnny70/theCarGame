import { type Ghost, parseGhost } from './ghost.ts'

const KEY = 'theCarGame.best.oval3' // byt namn när banan ändras, gamla tider gäller inte då
const GHOST_KEY = 'theCarGame.ghost.oval3'

/** Tolkar ett sparat rekord; allt som inte är en rimlig tid ignoreras. */
export function parseBest(text: string | null): number | null {
  const value = Number(text)
  return Number.isFinite(value) && value > 0 ? value : null
}

export function loadBest(): number | null {
  try {
    return parseBest(localStorage.getItem(KEY))
  } catch (error) {
    console.warn('Kunde inte läsa sparat rekord', error)
    return null
  }
}

export function saveBest(seconds: number): void {
  try {
    localStorage.setItem(KEY, String(seconds))
  } catch (error) {
    console.warn('Kunde inte spara rekordet', error)
  }
}

export function loadGhost(): Ghost | null {
  try {
    return parseGhost(localStorage.getItem(GHOST_KEY))
  } catch (error) {
    console.warn('Kunde inte läsa sparat spöke', error)
    return null
  }
}

export function saveGhost(ghost: Ghost): void {
  try {
    localStorage.setItem(GHOST_KEY, JSON.stringify(ghost))
  } catch (error) {
    console.warn('Kunde inte spara spöket', error)
  }
}
