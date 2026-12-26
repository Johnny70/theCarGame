import RAPIER from '@dimforge/rapier3d-compat'
import { type Layout, ROAD_WIDTH } from './trackBuilder.ts'

/** Körbara ytor för ramperna, en triangelremsa längs mittlinjen. */
export function createRampColliders(world: RAPIER.World, { path }: Layout): void {
  const half = ROAD_WIDTH / 2 + 1
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]
    const b = path[i]
    // Hoppkanten (brant ned på nästan ingen sträcka) får ingen yta.
    if (Math.max(a.y, b.y) <= 0 || b.distance - a.distance < 0.1) continue
    const corner = (p: typeof a, side: number): number[] => [p.x + p.dz * half * side, p.y - 0.07, p.z - p.dx * half * side]
    const vertices = new Float32Array([...corner(a, 1), ...corner(a, -1), ...corner(b, 1), ...corner(b, -1)])
    world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, new Uint32Array([0, 2, 1, 1, 2, 3])))
  }
}
