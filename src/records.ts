const KEY = 'theCarGame.best.oval'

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
