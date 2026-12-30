// Allt som hör till en bana. Den kan bytas ut utan att sidan laddas om, så att ljudet
// fortsätter att få spela och handkontrollen räcker.
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { createAdvertView, planAdverts } from './adverts.ts'
import { type Barriers, createBarriers } from './barriers.ts'
import { createBarrierView } from './barrierView.ts'
import { type Car, createCar } from './car.ts'
import { createDriftAssist } from './driftAssist.ts'
import { createCheckpointView } from './checkpointView.ts'
import { GRAVITY, PHYSICS_STEP } from './config.ts'
import { createLoopRide, type LoopRide } from './loop.ts'
import { createMinimap, type Minimap } from './minimap.ts'
import { createRace, type Race } from './race.ts'
import { createRaceHud, type RaceHud } from './raceHud.ts'
import { loadRun } from './records.ts'
import { createScenery } from './scenery.ts'
import { buildTrack, type Layout } from './trackBuilder.ts'
import type { TrackDef } from './tracks.ts'

export interface Stage {
  layout: Layout
  group: THREE.Group // banans grafik; läggs in i scenen av den som visar den
  world: RAPIER.World
  barriers: Barriers
  car: Car
  race: Race
  loop: LoopRide | null
  raceHud: RaceHud
  minimap: Minimap
  dispose(): void
}

export async function createStage(def: TrackDef, recordable: () => boolean): Promise<Stage> {
  const layout = buildTrack(def)
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  const barriers = createBarriers(world, layout.walls)
  const assist = createDriftAssist(layout.path, layout.def.laps !== null)
  const car = createCar(world, layout.start, (collider) => !barriers.isBarrier(collider), assist)
  const group = new THREE.Group()
  await Promise.all([
    createScenery(group, world, layout),
    createBarrierView(group, layout.walls),
    createCheckpointView(group, layout.checkpoints),
    createAdvertView(group, planAdverts(layout)),
  ])

  function dispose(): void {
    group.removeFromParent()
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      if (o instanceof THREE.InstancedMesh) o.dispose()
      o.geometry.dispose() // laddas upp igen om en annan bana använder samma modell
    })
    world.free()
  }

  return {
    layout,
    group,
    world,
    barriers,
    car,
    loop: layout.loop && createLoopRide(layout.loop),
    race: createRace(layout.finish, layout.checkpoints, layout.laps, loadRun(def.id), recordable),
    raceHud: createRaceHud(def),
    minimap: createMinimap(document.querySelector<HTMLCanvasElement>('#minimap')!, layout),
    dispose,
  }
}
