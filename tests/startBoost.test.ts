import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PHYSICS_STEP, START_BOOST } from '../src/config.ts'
import { createDrivetrain } from '../src/drivetrain.ts'
import { boostFor, createStartBoost, type StartBoost } from '../src/startBoost.ts'

/** Väntar `seconds` efter start och trycker sedan på gasen. */
function reactAfter(start: StartBoost, seconds: number) {
  for (let t = PHYSICS_STEP; t < seconds; t += PHYSICS_STEP) start.step(true, false, PHYSICS_STEP)
  return start.step(true, true, PHYSICS_STEP)
}

test('boosten minskar med reaktionstiden', () => {
  assert.equal(boostFor(START_BOOST.fullReaction), 1)
  assert.equal(boostFor(START_BOOST.zeroReaction), 0)
  assert.equal(boostFor(5), 0)
  assert.ok(boostFor(0.3) > boostFor(0.4))
})

test('snabb reaktion ger boost som tar slut', () => {
  const start = createStartBoost()
  const { result, acceleration } = reactAfter(start, 0.15)
  assert.ok(result && !result.jumped && result.boost === 1)
  assert.equal(acceleration, START_BOOST.acceleration)
  for (let i = 0; i < START_BOOST.seconds / PHYSICS_STEP; i++) start.step(true, true, PHYSICS_STEP)
  assert.equal(start.step(true, true, PHYSICS_STEP).acceleration, 0)
})

test('gas nedtryckt vid start är tjuvstart utan boost', () => {
  const start = createStartBoost()
  start.step(false, true, PHYSICS_STEP)
  const { result, acceleration } = start.step(true, true, PHYSICS_STEP)
  assert.deepEqual(result, { jumped: true })
  assert.equal(acceleration, 0)
})

test('att varva och släppa före start är tillåtet', () => {
  const start = createStartBoost()
  start.step(false, true, PHYSICS_STEP)
  start.step(false, false, PHYSICS_STEP)
  const { result } = reactAfter(start, 0.2)
  assert.ok(result && !result.jumped)
})

test('motorn går på tomgång i väntan på start och varvar med gas', () => {
  const drivetrain = createDrivetrain()
  const idle = drivetrain(0, false, 10, true)
  assert.equal(idle.running, true)
  let revved = idle
  for (let i = 0; i < 60; i++) revved = drivetrain(0, true, PHYSICS_STEP, true)
  assert.ok(revved.rpm > idle.rpm + 0.4)
  assert.equal(revved.gear, 'N')
})
