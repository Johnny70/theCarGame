import RAPIER from '@dimforge/rapier3d-compat'
import { RAMP_HEIGHT, type Layout, ROAD_WIDTH } from './trackBuilder.ts'
import { ROAD_SCALE } from './config.ts'

const SURFACE_Y = -0.07 // asfaltens höjd vid marken

/**
 * Varje ramp är en enda solid kil. Flera små ytor i rad ger skarvar
 * som bilen kan fastna i när den kommer i hög fart.
 */
export function createRampColliders(world: RAPIER.World, { pieces }: Layout): void {
  const half = ROAD_WIDTH / 2 + 1
  for (const piece of pieces) {
    if (piece.model !== 'roadRamp') continue
    // Bitens vridning är färdriktningen plus ett halvt varv.
    const heading = piece.turn - Math.PI
    const dx = Math.sin(heading)
    const dz = Math.cos(heading)
    const corners = [
      { along: -ROAD_SCALE / 2, y: SURFACE_Y },
      { along: ROAD_SCALE / 2, y: SURFACE_Y + RAMP_HEIGHT },
      { along: ROAD_SCALE / 2, y: SURFACE_Y },
    ].flatMap(({ along, y }) =>
      [half, -half].flatMap((side) => [piece.x + dx * along + dz * side, y, piece.z + dz * along - dx * side]),
    )
    const wedge = RAPIER.ColliderDesc.convexHull(new Float32Array(corners))
    if (!wedge) throw new Error('Kunde inte bygga rampens kollision')
    world.createCollider(wedge)
  }
}
