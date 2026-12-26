import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { ROAD_SCALE } from './config.ts'
import { centered, loadModel } from './models.ts'
import { createSurfacer } from './surfaces.ts'
import { textureTreeCrown } from './treeCrown.ts'
import {
  BACK_STRAIGHT_X,
  ROAD_WIDTH,
  START_LINE_Z,
  STRAIGHT_END,
  STRAIGHT_START,
  TURN_RADIUS,
} from './track.ts'

const GROUND_Y = -0.09
const ROAD_Y = -0.07 - 0.01 * ROAD_SCALE // lägger asfalten i nivå med hjulen
const CORNER_OFFSET = 1.5 * ROAD_SCALE // från kurvans mittpunkt till bitens mitt
const TREE_SCALE = 8
const TREE_MARGIN = 19

function createStartLine(): THREE.Mesh {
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
  line.rotation.x = -Math.PI / 2
  line.position.set(0, -0.05, START_LINE_Z)
  line.receiveShadow = true
  return line
}

/** Ovalbanan och omgivningen. Marken är plan, så vägen behöver ingen egen kollision. */
export async function createScenery(scene: THREE.Scene, world: RAPIER.World): Promise<void> {
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 1, 500).setTranslation(0, -1.07, 0))

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000),
    new THREE.MeshStandardMaterial({ color: 0x6fbf73, name: 'grass' }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = GROUND_Y
  ground.receiveShadow = true
  scene.add(ground, createStartLine())

  const [straight, corner, start, tree] = await Promise.all(
    ['roadStraight', 'roadCornerLarger', 'roadStart', 'treeLarge'].map(async (n) => centered(await loadModel(n))),
  )

  const surface = createSurfacer()
  for (const model of [ground, straight, corner, start]) surface(model)

  textureTreeCrown(tree, TREE_SCALE)

  const place = (model: THREE.Object3D, x: number, y: number, z: number, scale = ROAD_SCALE, turn = 0) => {
    const copy = model.clone()
    copy.position.set(x, y, z)
    copy.scale.setScalar(scale)
    copy.rotation.y = turn
    scene.add(copy)
  }

  // Startbiten är två rutor lång och har portalen mitt på startlinjen.
  place(start, 0, ROAD_Y, START_LINE_Z)
  for (let z = STRAIGHT_START + ROAD_SCALE / 2; z < STRAIGHT_END; z += ROAD_SCALE) {
    if (Math.abs(z - START_LINE_Z) > ROAD_SCALE) place(straight, 0, ROAD_Y, z)
    place(straight, BACK_STRAIGHT_X, ROAD_Y, z)
  }

  // Fyra kvartscirklar: [riktning i x, riktning i z, vridning].
  for (const [sx, sz, turn] of [
    [-1, 1, Math.PI / 2],
    [1, 1, Math.PI],
    [1, -1, -Math.PI / 2],
    [-1, -1, 0],
  ]) {
    const arcZ = sz > 0 ? STRAIGHT_END : STRAIGHT_START
    place(corner, TURN_RADIUS + sx * CORNER_OFFSET, ROAD_Y, arcZ + sz * CORNER_OFFSET, ROAD_SCALE, turn)
  }

  const plant = (x: number, z: number) => place(tree, x, GROUND_Y, z, TREE_SCALE)
  for (let z = STRAIGHT_START; z <= STRAIGHT_END; z += 24) {
    plant(-TREE_MARGIN, z)
    plant(BACK_STRAIGHT_X + TREE_MARGIN, z)
  }
  for (let z = STRAIGHT_START + 24; z < STRAIGHT_END; z += 36) plant(TURN_RADIUS, z)
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI
    const x = TURN_RADIUS - Math.cos(a) * (TURN_RADIUS + TREE_MARGIN)
    const reach = Math.sin(a) * (TURN_RADIUS + TREE_MARGIN)
    plant(x, STRAIGHT_END + reach)
    plant(x, STRAIGHT_START - reach)
  }
}
