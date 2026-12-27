import * as THREE from 'three'
import { ROAD_SCALE } from './config.ts'
import { centered, loadModel } from './models.ts'
import type { Gate } from './trackBuilder.ts'

/** Portaler som visar var mellantiderna tas. */
export async function createCheckpointView(scene: THREE.Object3D, gates: readonly Gate[]): Promise<void> {
  const arch = centered(await loadModel('overhead'))
  for (const gate of gates) {
    const copy = arch.clone()
    copy.position.set(gate.x, -0.09, gate.z)
    copy.rotation.y = Math.atan2(gate.dx, gate.dz)
    copy.scale.setScalar(ROAD_SCALE)
    scene.add(copy)
  }
}
