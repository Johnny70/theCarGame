import * as THREE from 'three'
import { centered, loadModel } from './models.ts'
import type { Segment } from './trackBuilder.ts'

const SCALE = 8 // ger en ungefär en meter hög sarg
const GROUND_Y = -0.09
const PIECES_PER_COLOR = 3

/** Ritar sargen med Kenneys barriärer, omväxlande röda och vita, som instanser. */
export async function createBarrierView(scene: THREE.Object3D, segments: readonly Segment[]): Promise<void> {
  const models = await Promise.all(['barrierRed', 'barrierWhite'].map(async (n) => centered(await loadModel(n))))
  const place = new THREE.Object3D()
  const matrix = new THREE.Matrix4()

  models.forEach((model, color) => {
    const mine = segments.filter((_, i) => Math.floor(i / PIECES_PER_COLOR) % models.length === color)
    model.updateMatrixWorld(true)
    const width = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).x
    model.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return
      const instances = new THREE.InstancedMesh(part.geometry, part.material, mine.length)
      mine.forEach(({ x, z, tx, tz, length, y, pitch }, i) => {
        place.position.set(x, GROUND_Y + y, z)
        place.rotation.set(0, Math.atan2(-tz, tx), pitch, 'YZX') // modellens längd går längs X
        place.scale.set(length / width, SCALE, SCALE)
        place.updateMatrix()
        instances.setMatrixAt(i, matrix.multiplyMatrices(place.matrix, part.matrixWorld))
      })
      instances.castShadow = instances.receiveShadow = true
      instances.frustumCulled = false
      scene.add(instances)
    })
  })
}
