import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sideUp, tiltSteer } from '../src/tilt.ts'

// Telefonen i liggande läge och rest mot spelaren. Medurs vridning = svänga höger.
function held(screenAngle: 90 | 270, clockwise: number, back = 30): number {
  const a = (clockwise * Math.PI) / 180
  const lean = (back * Math.PI) / 180
  // Tyngdkraften i skärmens axlar (höger, upp, ut mot spelaren) och sedan i telefonens.
  const [right, up, out] = [Math.sin(a) * Math.cos(lean), -Math.cos(a) * Math.cos(lean), -Math.sin(lean)]
  const [x, y] = screenAngle === 90 ? [up, -right] : [-up, right]
  // deviceorientation: y = -sin(beta), x = cos(beta) sin(gamma), z = -cos(beta) cos(gamma)
  const beta = Math.asin(-y)
  const gamma = Math.atan2(x, -out)
  return tiltSteer((beta * 180) / Math.PI, (gamma * 180) / Math.PI, screenAngle, 0.48)
}

for (const screenAngle of [90, 270] as const) {
  test(`skärmvinkel ${screenAngle}: medurs svänger höger, moturs vänster, rakt är rakt`, () => {
    assert.ok(Math.abs(held(screenAngle, 0)) < 0.01)
    assert.ok(held(screenAngle, 15) < -0.3)
    assert.ok(held(screenAngle, -15) > 0.3)
    assert.equal(held(screenAngle, 45), -1)
  })
}

test('nästan plant liggande telefon styr inte', () => {
  assert.equal(held(90, 30, 85), 0)
})

test('lagd på sidan syns vilken kant som är uppåt', () => {
  assert.equal(sideUp(0, -60), 90)
  assert.equal(sideUp(0, 60), 270)
  assert.equal(sideUp(70, 0), null)
})
