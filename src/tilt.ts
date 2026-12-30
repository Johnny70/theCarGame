// Räknar om telefonens lutning till rattutslag, som när man vrider en ratt.

export const TILT_LEVELS = [
  { id: 'calm', label: 'Lugn', full: 0.65 },
  { id: 'normal', label: 'Normal', full: 0.48 },
  { id: 'quick', label: 'Känslig', full: 0.33 },
] as const // full: så många radianer ger fullt utslag

const DEAD = 0.035 // radianer som räknas som rakt
const FLAT = 0.2 // ligger telefonen så nära plant går vinkeln inte att lita på

/**
 * `beta` och `gamma` i grader från deviceorientation, `screenAngle` hur skärmen är vriden.
 * Svarar -1 till 1, positivt åt vänster.
 */
export function tiltSteer(beta: number, gamma: number, screenAngle: number, full: number): number {
  const b = (beta * Math.PI) / 180
  const g = (gamma * Math.PI) / 180
  // Tyngdkraftens riktning i telefonens egna axlar: x åt höger, y mot överkanten (stående).
  const x = Math.cos(b) * Math.sin(g)
  const y = -Math.sin(b)
  // Samma sak sett i skärmens axlar, hur den än är vriden.
  const turn = ((screenAngle % 360) + 360) % 360
  const [right, up] = turn === 90 ? [-y, x] : turn === 270 ? [y, -x] : turn === 180 ? [-x, -y] : [x, y]
  if (Math.hypot(right, up) < FLAT) return 0
  // Ratten vriden medurs: tyngdkraften drar åt skärmens högra sida, och bilen ska åt höger.
  const roll = Math.atan2(right, -up)
  const beyond = Math.max(Math.abs(roll) - DEAD, 0) / (full - DEAD)
  return -Math.sign(roll) * Math.min(beyond, 1)
}

/**
 * Vilken sida av telefonen som vänds uppåt när den läggs ner med skärmen kvar på högkant:
 * 90 när högerkanten är uppåt, 270 när vänsterkanten är det, null när den inte lutar tydligt.
 */
export function sideUp(beta: number, gamma: number): 90 | 270 | null {
  const x = Math.cos((beta * Math.PI) / 180) * Math.sin((gamma * Math.PI) / 180) // tyngdkraften åt höger
  return x < -0.4 ? 90 : x > 0.4 ? 270 : null
}
