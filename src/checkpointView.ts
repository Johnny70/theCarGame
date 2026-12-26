import * as THREE from 'three'
import { ROAD_SCALE } from './config.ts'
import { centered, loadModel } from './models.ts'
import { CHECKPOINTS } from './track.ts'

/** Portaler som visar var mellantiderna tas. */
export async function createCheckpointView(scene: THREE.Scene): Promise<void> {
  const arch = centered(await loadModel('overhead'))
  for (const gate of CHECKPOINTS) {
    const copy = arch.clone()
    copy.position.set(gate.x, -0.09, gate.z)
    copy.rotation.y = Math.atan2(gate.dx, gate.dz)
    copy.scale.setScalar(ROAD_SCALE)
    scene.add(copy)
  }
}
