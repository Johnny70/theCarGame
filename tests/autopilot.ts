// Testförare: följer mittlinjen på en bana och bromsar inför kurvor.
import RAPIER from '@dimforge/rapier3d-compat'
import { createBarriers } from '../src/barriers.ts'
import { createCar } from '../src/car.ts'
import { GRAVITY, GROUND_HALF, PHYSICS_STEP } from '../src/config.ts'
import { createRace } from '../src/race.ts'
import { createLoopRide } from '../src/loop.ts'
import { MAX_RUN_SECONDS } from '../src/ghost.ts'
import { createRampColliders } from '../src/rampColliders.ts'
import { buildTrack, pointAt } from '../src/trackBuilder.ts'
import type { TrackDef } from '../src/tracks.ts'

export function autopilot(def: TrackDef) {
  const layout = buildTrack(def)
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(GROUND_HALF, 1, GROUND_HALF).setTranslation(0, -1.07, 0))
  createRampColliders(world, layout)
  const barriers = createBarriers(world, layout.walls)
  const car = createCar(world, layout.start, (collider) => !barriers.isBarrier(collider))
  const race = createRace(layout.finish, layout.checkpoints, layout.laps)
  const loop = layout.loop && createLoopRide(layout.loop)
  const { path } = layout
  const length = path[path.length - 1].distance

  let index = path.findIndex((p) => p.z >= layout.start.z)
  let hits = 0
  let minUp = 1
  let maxHeight = 0
  for (let i = 0; i < MAX_RUN_SECONDS / PHYSICS_STEP && race.state().phase !== 'finished'; i++) {
    const p = car.body.translation()
    // Flytta fram till närmaste punkt framåt.
    const distanceTo = (n: number): number => Math.hypot(path[n % path.length].x - p.x, path[n % path.length].z - p.z)
    while (distanceTo(index + 1) <= distanceTo(index) && (def.laps !== null || index + 2 < path.length)) index++
    const here = path[index % path.length].distance
    const speed = car.forwardSpeed()
    const ahead = (metres: number) => pointAt(path, def.laps === null ? here + metres : (here + metres) % length)

    const target = ahead(14 + speed * 0.25)
    const q = car.body.rotation()
    const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y))
    const wanted = Math.atan2(target.x - p.x, target.z - p.z)
    const error = Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading))
    // Skarpaste krökningen en bit fram avgör hur fort det får gå.
    const from = ahead(10)
    const to = ahead(30 + speed * 0.6)
    const bend = Math.abs(Math.atan2(from.dx * to.dz - from.dz * to.dx, from.dx * to.dx + from.dz * to.dz))
    const limit = bend > 0.5 ? 50 : bend > 0.2 ? 66 : 78
    const racing = race.state().phase === 'racing'
    if (!loop?.active()) car.update(
      {
        throttle: Number(racing && speed < limit),
        brake: Number(racing && speed > limit + 4),
        steer: Number(error > 0.04) - Number(error < -0.04),
        handbrake: false,
      },
      PHYSICS_STEP,
    )
    const before = car.body.translation()
    const velocity = car.body.linvel()
    world.step()
    if (racing) loop?.step(car.body, before, PHYSICS_STEP)
    if (!loop?.active() && barriers.apply(car.body, velocity, PHYSICS_STEP).impact > 3) hits++
    const after = car.body.translation()
    const r = car.body.rotation()
    if (!loop?.active()) minUp = Math.min(minUp, 1 - 2 * (r.x * r.x + r.z * r.z))
    maxHeight = Math.max(maxHeight, after.y)
    race.step(before, after, [after.x, after.y, after.z, r.x, r.y, r.z, r.w], PHYSICS_STEP)
  }
  const { phase, time } = race.state()
  return { finished: phase === 'finished', time, hits, minUp, maxHeight, position: car.body.translation(), layout }
}
