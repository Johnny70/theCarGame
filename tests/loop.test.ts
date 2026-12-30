import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LOOP, PHYSICS_STEP } from '../src/config.ts'
import { createLoopRide, inLoop, loopPoint, loopVantage, type Ridden } from '../src/loop.ts'

const SPEC = { x: 0, z: 0, dx: 0, dz: 1 }

/** En kropp som bara minns vad den blivit tillsagd. */
function fakeBody(speed: number, z = 0.1) {
  let position = { x: 0, y: 0.4, z }
  let velocity = { x: 0, y: 0, z: speed }
  const body: Ridden = {
    translation: () => position,
    linvel: () => velocity,
    setTranslation: (p) => (position = { x: p.x, y: p.y, z: p.z }),
    setRotation: () => {},
    setLinvel: (v) => (velocity = { x: v.x, y: v.y, z: v.z }),
    setAngvel: () => {},
  }
  return body
}

function drive(speed: number) {
  const ride = createLoopRide(SPEC)
  const body = fakeBody(speed)
  const result = ride.step(body, { x: 0, y: 0.4, z: -0.1 }, PHYSICS_STEP)
  let highest = 0
  for (let i = 0; ride.active() && i < 20 / PHYSICS_STEP; i++) {
    ride.step(body, body.translation(), PHYSICS_STEP)
    highest = Math.max(highest, body.translation().y)
  }
  return { result, highest, done: !ride.active(), position: body.translation(), velocity: body.linvel() }
}

test('med fart går bilen hela varvet och kommer ut framåt, förskjuten i sidled', () => {
  const run = drive(LOOP.minSpeed + 10)
  assert.equal(run.result, null)
  assert.ok(run.done)
  assert.ok(run.highest > 1.8 * LOOP.radius, 'upp till toppen')
  assert.ok(Math.abs(run.velocity.z - (LOOP.minSpeed + 10)) < 0.01, 'samma fart ut')
  assert.ok(Math.abs(run.position.z) < 0.5 && Math.abs(run.position.x - LOOP.shift / 2) < 0.01)
})

test('för långsamt rullar bilen tillbaka ut bakom ingången', () => {
  for (const speed of [2, 20, LOOP.minSpeed - 0.1]) {
    const run = drive(speed)
    assert.equal(run.result, 'short')
    assert.ok(run.done, `${speed} m/s fastnar inte`)
    assert.ok(run.highest < 1.9 * LOOP.radius, 'når inte toppen')
    assert.ok(run.velocity.z < 0 && run.position.z < 0, 'bakåt och bakom ingången')
  }
})

test('man fångas inte baklänges, och inte från vid sidan av banan', () => {
  const ride = createLoopRide(SPEC)
  assert.equal(ride.step(fakeBody(-30, -0.1), { x: 0, y: 0.4, z: 0.1 }, PHYSICS_STEP), null)
  ride.step(fakeBody(60), { x: LOOP.catchWidth + 5, y: 0.4, z: 0.1 }, PHYSICS_STEP)
  assert.ok(!ride.active())
})

test('in- och utfart går fria från varandra', () => {
  const gap = loopPoint(SPEC, Math.PI * 2).position.x - loopPoint(SPEC, 0).position.x
  assert.ok(gap > LOOP.width)
})

test('sidovyn står fritt vid sidan och gäller bara uppe i loopen', () => {
  const { eye } = loopVantage(SPEC)
  assert.ok(Math.abs(eye.x) > LOOP.shift + LOOP.width, 'utanför loopen')
  assert.ok(inLoop(SPEC, { x: 0, y: LOOP.radius, z: LOOP.radius }))
  assert.ok(!inLoop(SPEC, { x: 0, y: 0.4, z: 0 }), 'på vägen')
  assert.ok(!inLoop(SPEC, { x: 0, y: 5, z: 200 }), 'långt bort')
})
