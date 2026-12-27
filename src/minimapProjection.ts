// Översätter lägen på banan till punkter på kartan. Norr (+Z) är uppåt och +X åt vänster,
// så att kartan inte blir spegelvänd jämfört med vad föraren ser.

export interface MapPoint {
  x: number
  y: number
}

/** Passar in alla punkter i en kvadrat med sidan `size`, med `padding` runt om. */
export function createProjection(
  points: readonly { x: number; z: number }[],
  size: number,
  padding: number,
): (x: number, z: number) => MapPoint {
  const xs = points.map((p) => p.x)
  const zs = points.map((p) => p.z)
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2
  const midZ = (Math.min(...zs) + Math.max(...zs)) / 2
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
  const scale = (size - 2 * padding) / span
  return (x, z) => ({ x: size / 2 - (x - midX) * scale, y: size / 2 - (z - midZ) * scale })
}
