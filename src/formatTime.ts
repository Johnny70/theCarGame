/** Sekunder som m:ss.hh, eller streck om tid saknas. */
export function formatTime(seconds: number | null): string {
  if (seconds === null) return '–:––.––'
  const hundredths = Math.floor(seconds * 100)
  const minutes = Math.floor(hundredths / 6000)
  const rest = ((hundredths % 6000) / 100).toFixed(2).padStart(5, '0')
  return `${minutes}:${rest}`
}
