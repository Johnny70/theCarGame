// Automatisk kvalitet: går det trögt under körningen sänks upplösningen och skuggorna stegvis.
export interface Level {
  scale: number // andel av full upplösning per sida
  shadow: number // skuggkartans sida i pixlar, 0 = inga skuggor
}

export const LEVELS: readonly Level[] = [
  { scale: 1, shadow: 2048 },
  { scale: 0.85, shadow: 1024 },
  { scale: 0.7, shadow: 1024 },
  { scale: 0.55, shadow: 0 },
]

export const QUALITY = {
  slowFps: 48, // långsammare än så sänks kvaliteten
  seconds: 3, // så länge mäts varje steg
  settleSeconds: 1, // bortses från efter ett byte, medan skuggor och yta byggs om
  stallSeconds: 0.25, // längre bildrutor är avbrott, t.ex. ett flikbyte
  gain: 1.15, // så mycket snabbare måste lägsta steget vara för att sänkningen ska få stå kvar
}

/** Anropas varje bildruta under körning. Svarar med ett nytt steg när kvaliteten ska bytas. */
export function createQuality(): (frameSeconds: number) => number | null {
  let level = 0
  let first = 0 // bildfrekvensen i full kvalitet
  let done = false
  let skip = QUALITY.settleSeconds
  let time = 0
  let frames = 0

  return (frameSeconds) => {
    if (done || frameSeconds <= 0 || frameSeconds > QUALITY.stallSeconds) return null
    if (skip > 0) {
      skip -= frameSeconds
      return null
    }
    time += frameSeconds
    frames++
    if (time < QUALITY.seconds) return null
    const fps = frames / time
    time = frames = 0
    if (fps >= QUALITY.slowFps) return null

    skip = QUALITY.settleSeconds
    if (level === 0) first = fps
    if (level < LEVELS.length - 1) return ++level
    done = true
    // Gav inget steg någon fart är det inte grafiken som bromsar; då är det bättre att det ser bra ut.
    return fps < first * QUALITY.gain ? (level = 0) : null
  }
}
