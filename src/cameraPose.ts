// Var kameran står i förhållande till bilen. Utan grafik, så att det går att testa.
import { CAMERA } from './config.ts'

export interface CameraPose {
  angle: number // radianer runt bilen från nosen; π är rakt bakom
  distance: number
  height: number
  lookAhead: number // hur långt framför bilen kameran tittar
}

export const CHASE_POSE: CameraPose = {
  angle: Math.PI,
  distance: CAMERA.distance,
  height: CAMERA.height,
  lookAhead: CAMERA.lookAhead,
}

/** Ett varv runt bilen, progress 0–1. Börjar och slutar i körläget så att det inte hoppar. */
export function introPose(progress: number): CameraPose {
  const t = Math.min(Math.max(progress, 0), 1)
  const turned = t * t * (3 - 2 * t) // mjuk start och inbromsning
  const closeness = Math.sin(Math.PI * t)
  const blend = (from: number, to: number): number => from + (to - from) * closeness
  return {
    angle: Math.PI + 2 * Math.PI * turned,
    distance: blend(CAMERA.distance, CAMERA.introDistance),
    height: blend(CAMERA.height, CAMERA.introHeight),
    lookAhead: blend(CAMERA.lookAhead, 0),
  }
}

/** Kameran under en startnedräkning: ett varv som är klart strax före "kör". */
export function countdownPose(total: number, remaining: number): CameraPose {
  return introPose((total - remaining) / (total - CAMERA.settleSeconds))
}

export const WARMUP_POSE: CameraPose = {
  angle: CAMERA.warmupAngle,
  distance: CAMERA.warmupDistance,
  height: CAMERA.warmupHeight,
  lookAhead: 0,
}

/** Långsam rundtur bakom menyn. */
export function menuPose(seconds: number): CameraPose {
  return {
    angle: seconds * CAMERA.menuTurnSpeed + Math.PI * 0.75,
    distance: CAMERA.menuDistance,
    height: CAMERA.menuHeight,
    lookAhead: 0,
  }
}
