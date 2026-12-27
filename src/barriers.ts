// Sargarnas fysik: mjuk träff utan studs, men den kostar fart.
import RAPIER from '@dimforge/rapier3d-compat'
import { BARRIER } from './config.ts'
import { BARRIER_HALF_THICKNESS, type Segment } from './trackBuilder.ts'

export interface Barriers {
  isBarrier(collider: RAPIER.Collider): boolean
  /**
   * Anropas efter varje fysiksteg med farten före steget. Bromsar bilen vid kontakt
   * och returnerar smällens hastighet in i sargen (m/s), noll om ingen ny smäll.
   * `end` anger att det var väggen i slutet av en sträcka,
   * `touching` att bilen ligger emot en sarg.
   */
  apply(body: RAPIER.RigidBody, velocityBefore: { x: number; z: number }, dt: number): { impact: number; end: boolean; touching: boolean }
}

interface Wall {
  x: number // normal
  z: number
  end: boolean
}

/** Andel av farten som går förlorad vid en smäll. */
export function impactLoss(impactSpeed: number): number {
  return Math.min(Math.max(impactSpeed, 0) * BARRIER.impactLossPerSpeed, BARRIER.maxImpactLoss)
}

export function createBarriers(world: RAPIER.World, segments: readonly Segment[]): Barriers {
  const normals = new Map<number, Wall>()
  const HALF_HEIGHT = 8 // mycket högre än den syns, så att bilen inte flyger ur banan i hoppen

  for (const { x, z, tx, tz, length, end } of segments) {
    const yaw = Math.atan2(tx, tz)
    const collider = world.createCollider(
      RAPIER.ColliderDesc.cuboid(BARRIER_HALF_THICKNESS, HALF_HEIGHT, length / 2 + 0.1)
        .setTranslation(x, HALF_HEIGHT - 0.1, z)
        .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
        .setFriction(BARRIER.friction)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setRestitution(0),
    )
    normals.set(collider.handle, { x: tz, z: -tx, end })
  }

  let touchedBefore = new Set<Wall>()

  /** Sargbitarna som bilen ligger emot just nu. */
  function touchedWalls(body: RAPIER.RigidBody): Wall[] {
    const found: Wall[] = []
    for (let i = 0; i < body.numColliders(); i++) {
      const chassis = body.collider(i)
      world.contactPairsWith(chassis, (other) => {
        const wall = normals.get(other.handle)
        if (!wall) return
        world.contactPair(chassis, other, (manifold) => {
          for (let c = 0; c < manifold.numContacts(); c++) {
            if (manifold.contactDist(c) < BARRIER.contactDistance) found.push(wall)
          }
        })
      })
    }
    return found
  }

  return {
    isBarrier: (collider) => normals.has(collider.handle),
    apply(body, velocityBefore, dt) {
      const walls = touchedWalls(body)
      // Slutväggen räknas som en ny smäll även om man redan skrapar längs sidan.
      const endWall = walls.find((w) => w.end)
      const isNewEndHit = endWall !== undefined && ![...touchedBefore].some((w) => w.end)
      const hit = isNewEndHit ? endWall : touchedBefore.size === 0 ? walls[0] : undefined
      touchedBefore = new Set(walls)
      if (walls.length === 0) return { impact: 0, end: false, touching: false }

      const impact = hit ? Math.abs(velocityBefore.x * hit.x + velocityBefore.z * hit.z) : 0
      const keep = (1 - impactLoss(impact)) * Math.exp(-BARRIER.scrapeDrag * dt)
      const v = body.linvel()
      body.setLinvel({ x: v.x * keep, y: v.y, z: v.z * keep }, true)
      // Sidosargen får inte tippa bilen. Slutväggen lämnas, där ska det smälla ordentligt.
      if (!endWall) body.setAngvel({ x: 0, y: body.angvel().y, z: 0 }, true)
      return { impact, end: hit?.end ?? false, touching: true }
    },
  }
}
