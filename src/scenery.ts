import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { ROAD_SCALE } from './config.ts'
import { planDecor } from './decorPlan.ts'
import { centered, loadModel } from './models.ts'
import { GROUND_HALF, LOOP } from './config.ts'
import { createLandmarkView } from './landmarkView.ts'
import { distanceTo, planLandmarks } from './landmarks.ts'
import { createLoopView } from './loopView.ts'
import { createRampColliders } from './rampColliders.ts'
import { createRoadRibbon } from './roadRibbon.ts'
import { createSurfacer } from './surfaces.ts'
import { textureTreeCrown } from './treeCrown.ts'
import { BARRIER_OFFSET, type Gate, type Layout, ROAD_WIDTH, RAMP_FLATTEN } from './trackBuilder.ts'

const GROUND_Y = -0.09
const GROUND_TILES = 128 // 125 m per ruta
const ROAD_Y = -0.07 - 0.01 * ROAD_SCALE // lägger asfalten i nivå med hjulen
const TREE_SCALE = 8
const TREE_MARGIN = 9 // utanför sargen
const TREE_SPACING = 36

function createCheckeredLine(gate: Gate): THREE.Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 2
  const context = canvas.getContext('2d')!
  for (let x = 0; x < canvas.width; x++) {
    for (let y = 0; y < canvas.height; y++) {
      context.fillStyle = (x + y) % 2 ? '#111' : '#fff'
      context.fillRect(x, y, 1, 1)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.colorSpace = THREE.SRGBColorSpace
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_WIDTH * 0.85, ROAD_WIDTH * 0.85 * (2 / 16)),
    new THREE.MeshStandardMaterial({ map: texture }),
  )
  line.rotation.set(-Math.PI / 2, 0, Math.atan2(gate.dx, gate.dz))
  line.position.set(gate.x, -0.05, gate.z)
  line.receiveShadow = true
  return line
}

/** Banan och omgivningen. Marken är plan; bara ramperna behöver egen kollision. */
export async function createScenery(scene: THREE.Object3D, world: RAPIER.World, layout: Layout): Promise<void> {
  world.createCollider(RAPIER.ColliderDesc.cuboid(GROUND_HALF, 1, GROUND_HALF).setTranslation(0, -1.07, 0))
  createRampColliders(world, layout)

  const city = layout.def.landscape === 'monaco'
  const ground = new THREE.Mesh(
    // Uppdelat i rutor: med två jättetrianglar blir djupet så grovt att gräset flimrar genom asfalten.
    new THREE.PlaneGeometry(2 * GROUND_HALF, 2 * GROUND_HALF, GROUND_TILES, GROUND_TILES),
    // Monaco är stad: stenlagt i stället för gräs.
    new THREE.MeshStandardMaterial(city ? { color: 0xaaa499 } : { color: 0x6fbf73, name: 'grass' }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = GROUND_Y
  ground.receiveShadow = true
  scene.add(ground)

  const [straight, corner, larger, ramp, start, tree] = await Promise.all(
    ['roadStraight', 'roadCornerLarge', 'roadCornerLarger', 'roadRamp', 'roadStart', 'treeLarge'].map(async (n) =>
      centered(await loadModel(n)),
    ),
  )
  const models = { roadStraight: straight, roadCornerLarge: corner, roadCornerLarger: larger, roadRamp: ramp }

  const surface = await createSurfacer()
  for (const model of [ground, straight, corner, larger, ramp, start]) surface(model)
  textureTreeCrown(tree, TREE_SCALE)
  if (layout.def.route) {
    const road = createRoadRibbon(layout.path)
    surface(road)
    scene.add(road)
  }

  const place = (model: THREE.Object3D, x: number, y: number, z: number, scale = ROAD_SCALE, turn = 0) => {
    const copy = model.clone()
    copy.position.set(x, y, z)
    copy.scale.setScalar(scale)
    copy.rotation.y = turn
    scene.add(copy)
    return copy
  }

  // Portalen vid start och mål. Den är två rutor lång och ersätter vägbitarna under sig.
  const lines = layout.finish === layout.startLine ? [layout.startLine] : [layout.startLine, layout.finish]
  for (const gate of lines) {
    scene.add(createCheckeredLine(gate))
    place(start, gate.x, ROAD_Y + 0.005, gate.z, ROAD_SCALE, Math.atan2(gate.dx, gate.dz))
  }
  for (const piece of layout.pieces) {
    const covered = lines.some((g) => piece.model === 'roadStraight' && Math.hypot(piece.x - g.x, piece.z - g.z) < ROAD_SCALE)
    if (covered) continue
    const flatten = piece.model === 'roadRamp' ? RAMP_FLATTEN : 1
    // Asfalten ligger 0.01 över modellens botten, så en tillplattad bit måste sänkas mindre.
    const y = ROAD_Y + 0.01 * ROAD_SCALE * (1 - flatten)
    const copy = place(models[piece.model], piece.x, y, piece.z, ROAD_SCALE, piece.turn)
    copy.scale.y *= flatten
  }

  // Runt loopen hålls fritt, så att kameran ser hela varvet.
  const open = (x: number, z: number): boolean => !layout.loop || Math.hypot(x - layout.loop.x, z - layout.loop.z) > LOOP.clearance
  if (layout.loop) scene.add(createLoopView(layout.loop))
  const landmarks = planLandmarks(layout)
  scene.add(await createLandmarkView(landmarks, GROUND_Y))
  // Läktarna står alltid kvar; tält, skyltar och träd får inte hamna inne i ett hus.
  const free = (x: number, z: number, radius: number): boolean => landmarks.every((p) => distanceTo(p, x, z) > radius)
  const decor = planDecor(layout).filter(
    (d) => open(d.x, d.z) && (d.model.startsWith('grandStand') || (!city && free(d.x, d.z, d.radius))),
  )
  const names = [...new Set(decor.map((d) => d.model))]
  const props = new Map(await Promise.all(names.map(async (n) => [n, centered(await loadModel(n))] as const)))
  for (const d of decor) place(props.get(d.model)!, d.x, GROUND_Y, d.z, d.scale, d.turn)

  // Träd längs båda sidor, men aldrig nära någon del av banan eller inne i en kuliss.
  let next = 0
  for (const p of layout.path) {
    if (p.distance < next) continue
    next = p.distance + TREE_SPACING
    for (const side of [1, -1]) {
      const reach = side * (BARRIER_OFFSET + TREE_MARGIN)
      const x = p.x + p.dz * reach
      const z = p.z - p.dx * reach
      const vacant = layout.path.every((other) => Math.hypot(other.x - x, other.z - z) > BARRIER_OFFSET + 6)
      const clear = decor.every((d) => Math.hypot(d.x - x, d.z - z) > d.radius + 2)
      if (!city && clear && vacant && open(x, z) && free(x, z, 3)) place(tree, x, GROUND_Y, z, TREE_SCALE)
    }
  }
}
