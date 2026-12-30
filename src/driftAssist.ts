// Sladdhjälp: under sladden följer bilen vägen, och ratten väljer spåret. Utan den svänger
// sladden lika fort oavsett kurva och går lätt rakt in i innersargen.
import { DRIFT_ASSIST } from './config.ts'
import type { PathPoint } from './trackBuilder.ts'

export interface Mover {
  x: number
  z: number
  vx: number
  vz: number
}

export interface DriftAssist {
  /** Blandar sladdens egen vridning (radianer/s) med den som behövs för att följa vägen. */
  (mover: Mover, steer: number, turn: number): number
  /** Så fort vägen framför svänger i den här farten, radianer/s. Positivt åt vänster. */
  bend(mover: Mover): number
}

const NEAR = 40 // så många punkter åt vardera håll räcker för att följa med längs vägen
const LOST = 30 // meter; längre bort än så söks hela banan, t.ex. efter omstart

export function createDriftAssist(path: readonly PathPoint[], loop: boolean): DriftAssist {
  let at = 0
  const index = (i: number): number => (loop ? (i + path.length) % path.length : Math.max(0, Math.min(path.length - 1, i)))

  function nearest(x: number, z: number): number {
    const away = (i: number): number => Math.hypot(path[i].x - x, path[i].z - z)
    let best = at
    for (let i = at - NEAR; i <= at + NEAR; i++) if (away(index(i)) < away(best)) best = index(i)
    if (away(best) > LOST) for (let i = 0; i < path.length; i++) if (away(i) < away(best)) best = i
    return (at = best)
  }

  /** Vägen här och en bit fram, eller null vid körning åt fel håll eller långt utanför. */
  function sight(x: number, z: number, vx: number, vz: number): { here: PathPoint; ahead: PathPoint; look: number } | null {
    const speed = Math.hypot(vx, vz)
    if (speed === 0) return null
    const here = path[nearest(x, z)]
    if (vx * here.dx + vz * here.dz <= 0 || Math.hypot(here.x - x, here.z - z) > LOST) return null

    const length = path[path.length - 1].distance
    const look = Math.max(DRIFT_ASSIST.minAhead, speed * DRIFT_ASSIST.seconds)
    let ahead = at
    for (let i = 1; i < path.length; i++) {
      ahead = index(at + i)
      const gap = path[ahead].distance - here.distance
      if ((loop && gap < 0 ? gap + length : gap) >= look) break
    }
    return { here, ahead: path[ahead], look }
  }

  const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle))

  const assist = ({ x, z, vx, vz }: Mover, steer: number, turn: number): number => {
    const seen = DRIFT_ASSIST.strength === 0 ? null : sight(x, z, vx, vz)
    // Utan väg i sikte får föraren klara sig själv.
    if (!seen) return turn
    // Målet ligger en bit fram, förskjutet i sidled efter ratten. Vänster om riktningen är (dz, -dx).
    const p = seen.ahead
    const tx = p.x + p.dz * steer * DRIFT_ASSIST.line - x
    const tz = p.z - p.dx * steer * DRIFT_ASSIST.line - z
    const off = wrap(Math.atan2(tx, tz) - Math.atan2(vx, vz))
    // Vridningen som ger en båge genom målet.
    const follow = (2 * Math.hypot(vx, vz) * Math.sin(off)) / Math.max(Math.hypot(tx, tz), 1)
    const limited = Math.max(-DRIFT_ASSIST.maxTurn, Math.min(DRIFT_ASSIST.maxTurn, follow))
    return turn + (limited - turn) * DRIFT_ASSIST.strength
  }

  const bend = ({ x, z, vx, vz }: Mover): number => {
    const seen = sight(x, z, vx, vz)
    if (!seen) return 0
    const { here, ahead, look } = seen
    return (wrap(Math.atan2(ahead.dx, ahead.dz) - Math.atan2(here.dx, here.dz)) * Math.hypot(vx, vz)) / look
  }

  return Object.assign(assist, { bend })
}
