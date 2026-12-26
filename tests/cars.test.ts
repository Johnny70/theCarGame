import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { CARS, findCar } from '../src/cars/index.ts'

for (const car of CARS) {
  test(`${car.name}: har hjul för alla fyra i fysiken och ytor för dekalerna`, () => {
    const model = car.build()
    const wheels = model.children.filter((child) => child.userData.wheel !== undefined)
    assert.deepEqual([...new Set(wheels.map((w) => w.userData.wheel))].sort(), [0, 1, 2, 3])
    for (const wheel of wheels) assert.equal(Math.sign(wheel.position.x), wheel.userData.wheel % 2 === 0 ? 1 : -1)
    for (const { target } of car.decals) assert.ok(model.getObjectByName(target) instanceof THREE.Mesh, target)
  })
}

test('sexhjulingen är förvald och har sex hjul', () => {
  assert.equal(findCar(null).id, 'sexhjuling')
  assert.equal(findCar('okänd').id, 'sexhjuling')
  const wheels = findCar(null).build().children.filter((child) => child.userData.wheel !== undefined)
  assert.equal(wheels.length, 6)
})
