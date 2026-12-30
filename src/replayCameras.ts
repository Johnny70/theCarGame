// Reprisens kameror: var de står och vart de tittar, utifrån bilens läge och banan.
import { Quaternion, Vector3 } from 'three'
import { BARRIER_OFFSET, type PathPoint } from './trackBuilder.ts'

export const CAMERAS = ['auto', 'tv', 'chase', 'helicopter', 'onboard'] as const
export type CameraName = (typeof CAMERAS)[number]
export type Angle = Exclude<CameraName, 'auto'>

export const CAMERA_LABELS: Record<CameraName, string> = {
  auto: 'Regi',
  tv: 'Tv-kamera',
  chase: 'Bakom',
  helicopter: 'Helikopter',
  onboard: 'Ombord',
}

// Regin klipper mellan vinklarna, med banans tv-kameror oftast.
const PROGRAM: readonly Angle[] = ['tv', 'chase', 'tv', 'helicopter', 'tv', 'onboard']
export const SHOT_SECONDS = 4
const TV_SPACING = 90 // meter mellan tv-kamerorna längs banan
const TV_LEAD = 30 // meter framför bilen den valda kameran helst står

export function directed(camera: CameraName, time: number): Angle {
  return camera === 'auto' ? PROGRAM[Math.floor(time / SHOT_SECONDS) % PROGRAM.length] : camera
}

/** Kameror på stativ utanför sargen, växelvis på var sida. */
export function tvCameras(path: readonly PathPoint[]): Vector3[] {
  const found: Vector3[] = []
  let next = 0
  for (const p of path) {
    if (p.distance < next) continue
    next = p.distance + TV_SPACING
    const side = (found.length % 2 ? -1 : 1) * (BARRIER_OFFSET + 5)
    found.push(new Vector3(p.x + p.dz * side, 4 + (found.length % 3) * 2.5, p.z - p.dx * side))
  }
  return found
}

export interface Shot {
  eye: Vector3
  look: Vector3
  up: Vector3
  fov: number
}

/** `heading` är bilens kurs i planet, utjämnad av den som anropar. */
export function frame(
  angle: Angle,
  car: Vector3,
  rotation: Quaternion,
  heading: Vector3,
  cameras: readonly Vector3[],
): Shot {
  const up = new Vector3(0, 1, 0)
  const at = (along: number, height: number): Vector3 => car.clone().addScaledVector(heading, along).setY(car.y + height)
  if (angle === 'chase') return { eye: at(-10, 3.5), look: at(8, 1), up, fov: 65 }
  if (angle === 'helicopter') return { eye: at(-28, 32), look: at(6, 0), up, fov: 45 }
  if (angle === 'onboard') {
    // Följer med bilens alla rörelser, även upp och ner i loopen.
    const mounted = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyQuaternion(rotation).add(car)
    return { eye: mounted(0, 2.3, -1.6), look: mounted(0, 1.4, 12), up: up.applyQuaternion(rotation), fov: 75 }
  }
  const ahead = at(TV_LEAD, 0)
  const eye = cameras.reduce((best, c) => (c.distanceToSquared(ahead) < best.distanceToSquared(ahead) ? c : best))
  // Zoomar så att bilen fyller ungefär lika mycket på håll som nära.
  const fov = Math.min(Math.max((Math.atan(9 / eye.distanceTo(car)) * 360) / Math.PI, 14), 60)
  return { eye: eye.clone(), look: car.clone().setY(car.y + 0.8), up, fov }
}
