// Den ritade bilen mäts mot vägen medan fysiken kör, svänger och bromsar.
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { createCar } from '../src/car.ts'
import { CARS } from '../src/cars/index.ts'
import { AXLE_HEIGHT } from '../src/cars/parts.ts'
import { CAR_SCALE, GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { bodyHeight, bodyLift, levelled, wheelHeights } from '../src/rideHeight.ts'

before(() => RAPIER.init())

const ROAD_Y = -0.07

test('ingen bil ritas nere i vägen, varken rakt fram, i sväng eller under inbromsning', () => {
  for (const spec of CARS) {
    const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
    world.timestep = PHYSICS_STEP
    world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, -1.07, 0))
    const car = createCar(world, { x: 0, y: 0.5, z: 0 })
    const model = spec.build()
    model.scale.setScalar(CAR_SCALE)
    const group = new THREE.Group().add(model)
    const wheels = model.children.filter((child) => child.userData.wheel !== undefined)
    const numbers = wheels.map((node) => node.userData.wheel as number)
    for (const [seconds, throttle, brake, steer] of [[5, 1, 0, 0], [2, 1, 0, 1], [2, 1, 0, -1], [0.7, 0, 1, 1]]) {
      for (let step = 0; step < seconds / PHYSICS_STEP; step++) {
        car.update({ throttle, brake, steer, handbrake: false }, PHYSICS_STEP)
        world.step()
        if (step % 12 !== 11 || car.airborne()) continue
        group.position.copy(car.body.translation())
        levelled(group.quaternion.copy(car.body.rotation()))
        const heights = wheelHeights(car, numbers, group.position, group.quaternion)
        const lift = bodyLift(heights.map((height) => height - AXLE_HEIGHT))
        model.position.y = bodyHeight(lift, 0)
        wheels.forEach((node, i) => (node.position.y = heights[i] - node.userData.drop - lift))
        group.updateMatrixWorld(true)
        const lowest = new THREE.Box3().setFromObject(group, true).min.y - ROAD_Y
        assert.ok(lowest > -0.05, `${spec.name}: ${(lowest * 100).toFixed(0)} cm under vägen`)
      }
    }
  }
})

test('kurs och lutning framåt behålls, och en bil som slagit runt lämnas i fred', () => {
  const turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 1, 0.7, 'YXZ'))
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(turned)
  assert.ok(new THREE.Vector3(0, 0, 1).applyQuaternion(levelled(turned)).distanceTo(forward) < 1e-6)
  const flipped = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI)
  assert.ok(levelled(flipped.clone()).angleTo(flipped) < 1e-6)
})

test('vid start står varje hjul på vägen, på alla bilar', () => {
  for (const spec of CARS) {
    const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
    world.timestep = PHYSICS_STEP
    world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, -1.07, 0))
    const car = createCar(world, { x: 0, y: 0.5, z: 0 })
    car.reset()
    for (let i = 0; i < 30; i++) { // som placeAtStart i main.ts
      car.update({ throttle: 0, brake: 0, steer: 0, handbrake: true }, PHYSICS_STEP)
      world.step()
    }
    const model = spec.build()
    model.scale.setScalar(CAR_SCALE)
    const group = new THREE.Group().add(model)
    const wheels = model.children.filter((child) => child.userData.wheel !== undefined)
    group.position.copy(car.body.translation())
    levelled(group.quaternion.copy(car.body.rotation()))
    const heights = wheelHeights(car, wheels.map((n) => n.userData.wheel as number), group.position, group.quaternion)
    const lift = bodyLift(heights.map((height) => height - AXLE_HEIGHT))
    model.position.y = bodyHeight(lift, 0)
    wheels.forEach((node, i) => (node.position.y = heights[i] - node.userData.drop - lift))
    group.updateMatrixWorld(true)
    wheels.forEach((node, i) => {
      const gap = new THREE.Box3().setFromObject(node, true).min.y - ROAD_Y
      assert.ok(Math.abs(gap) < 0.03, `${spec.name} hjul ${i}: ${(gap * 100).toFixed(1)} cm från vägen`)
    })
  }
})
