import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatTime } from '../src/formatTime.ts'
import { createLapTimer, type LapEvent, type LapTimer } from '../src/lapTimer.ts'
import { parseBest } from '../src/records.ts'
import { CHECKPOINTS, type Gate, START_GATE } from '../src/track.ts'

/** Passerar porten rakt i dess riktning. */
function pass(timer: LapTimer, gate: Gate, dt = 1): LapEvent {
  return timer.step(
    { x: gate.x - gate.dx, z: gate.z - gate.dz },
    { x: gate.x + gate.dx, z: gate.z + gate.dz },
    dt,
  )
}

const timer = (best: number | null = null): LapTimer => createLapTimer(START_GATE, CHECKPOINTS, best)

test('ett fullt varv ger tid och rekord', () => {
  const laps = timer()
  assert.equal(pass(laps, START_GATE), 'started')
  for (const gate of CHECKPOINTS) assert.equal(pass(laps, gate), 'checkpoint')
  assert.equal(pass(laps, START_GATE), 'record')
  // 0,5 s efter start + 3 kontroller + 0,5 s fram till mållinjen
  assert.equal(laps.state().last, 4)
  assert.equal(laps.state().best, 4)
})

test('genvägar räknas inte', () => {
  const laps = timer()
  pass(laps, START_GATE)
  pass(laps, CHECKPOINTS[0])
  assert.equal(pass(laps, START_GATE), 'invalid')
  assert.equal(laps.state().last, null)
})

test('ett långsammare varv ersätter inte rekordet', () => {
  const laps = timer(1)
  pass(laps, START_GATE)
  for (const gate of CHECKPOINTS) pass(laps, gate)
  assert.equal(pass(laps, START_GATE), 'lap')
  assert.equal(laps.state().best, 1)
})

test('startlinjen räknas inte baklänges eller vid sidan av banan', () => {
  const laps = timer()
  const { x, z } = START_GATE
  assert.equal(laps.step({ x, z: z + 1 }, { x, z: z - 1 }, 1), null)
  assert.equal(laps.step({ x: x + 50, z: z - 1 }, { x: x + 50, z: z + 1 }, 1), null)
  assert.equal(laps.state().running, false)
})

test('omstart avbryter varvet men behåller rekordet', () => {
  const laps = timer(30)
  pass(laps, START_GATE)
  laps.reset()
  assert.deepEqual(laps.state(), { running: false, current: 0, last: null, best: 30, passed: 0 })
})

test('tider formateras och trasiga rekord ignoreras', () => {
  assert.equal(formatTime(65.4321), '1:05.43')
  assert.equal(formatTime(null), '–:––.––')
  for (const bad of [null, '', 'abc', '-3', 'Infinity']) assert.equal(parseBest(bad), null)
  assert.equal(parseBest('12.5'), 12.5)
})
