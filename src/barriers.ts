// Sargarnas fysik: mjuk träff utan studs, men den kostar fart.
import RAPIER from '@dimforge/rapier3d-compat'
import { barrierSegments, BARRIER_HALF_THICKNESS } from './barrierLayout.ts'
import { BARRIER } from './config.ts'
import { outwardNormal } from './track.ts'

export interface Barriers {
  isBarrier(collider: RAPIER.Collider): boolean
  /**
   * Anropas efter varje fysiksteg med farten före steget. Bromsar bilen vid kontakt
   * och returnerar smällens hastighet in i sargen (m/s), noll om ingen ny smäll.
   */
  apply(body: RAPIER.RigidBody, velocityBefore: { x: number; z: number }, dt: number): number
}

/** Andel av farten som går förlorad vid en smäll. */
export function impactLoss(impactSpeed: number): number {
  return Math.min(Math.max(impactSpeed, 0) * BARRIER.impactLossPerSpeed, BARRIER.maxImpactLoss)
}

export function createBarriers(world: RAPIER.World): Barriers {
  const handles = new Set<number>()
  const HALF_HEIGHT = 1.5 // högre än den syns, så att bilen inte välter över

  for (const { x, z, tx, tz, length } of barrierSegments()) {
    const yaw = Math.atan2(tx, tz)
    const collider = world.createCollider(
      RAPIER.ColliderDesc.cuboid(BARRIER_HALF_THICKNESS, HALF_HEIGHT, length / 2 + 0.1)
        .setTranslation(x, HALF_HEIGHT - 0.1, z)
        .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
        .setFriction(BARRIER.friction)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setRestitution(0),
    )
    handles.add(collider.handle)
  }

  let wasTouching = false

  function isTouching(body: RAPIER.RigidBody): boolean {
    let touching = false
    for (let i = 0; i < body.numColliders(); i++) {
      const chassis = body.collider(i)
      world.contactPairsWith(chassis, (other) => {
        if (!handles.has(other.handle)) return
        world.contactPair(chassis, other, (manifold) => {
          for (let c = 0; c < manifold.numContacts(); c++) {
            if (manifold.contactDist(c) < BARRIER.contactDistance) touching = true
          }
        })
      })
    }
    return touching
  }

  return {
    isBarrier: (collider) => handles.has(collider.handle),
    apply(body, velocityBefore, dt) {
      const touching = isTouching(body)
      const isNewHit = touching && !wasTouching
      wasTouching = touching
      if (!touching) return 0

      const position = body.translation()
      const { nx, nz, offset } = outwardNormal(position.x, position.z)
      const side = Math.sign(offset) // +1 vid yttersargen, -1 vid innersargen
      const impact = isNewHit ? Math.max((velocityBefore.x * nx + velocityBefore.z * nz) * side, 0) : 0

      const keep = (1 - impactLoss(impact)) * Math.exp(-BARRIER.scrapeDrag * dt)
      const v = body.linvel()
      body.setLinvel({ x: v.x * keep, y: v.y, z: v.z * keep }, true)
      return impact
    },
  }
}
