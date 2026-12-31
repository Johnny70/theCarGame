import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RACE } from '../src/config.ts'
import { formatDelta, formatTime } from '../src/formatTime.ts'
import { parseRun, type Pose, sampleAt } from '../src/ghost.ts'
import { medalFor } from '../src/medals.ts'
import { createRace, type Race, type RaceEvent } from '../src/race.ts'
import { buildTrack, type Gate } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

const OVAL = TRACKS[0]
const { finish: START_GATE, checkpoints: CHECKPOINTS } = buildTrack(OVAL)
const LAPS = 3
const POSE: Pose = [0, 0, 0, 0, 0, 0, 1]

/** Passerar porten rakt i dess riktning. */
function pass(race: Race, gate: Gate, dt = 1): RaceEvent {
  const from = { x: gate.x - gate.dx, z: gate.z - gate.dz }
  return race.step(from, { x: gate.x + gate.dx, z: gate.z + gate.dz }, POSE, dt)
}

function started(): Race {
  const race = createRace(START_GATE, CHECKPOINTS, LAPS)
  race.step({ x: 0, z: 0 }, { x: 0, z: 0 }, POSE, RACE.countdownSeconds)
  return race
}

function drive(race: Race, dt = 1): RaceEvent {
  let event: RaceEvent = null
  for (let lap = 0; lap < LAPS; lap++) {
    for (const gate of CHECKPOINTS) pass(race, gate, dt)
    event = pass(race, START_GATE, dt)
  }
  return event
}

test('nedräkningen ger tre toner och sedan start', () => {
  const race = createRace(START_GATE, CHECKPOINTS, LAPS)
  const events: RaceEvent[] = []
  for (let i = 0; i < 400 && race.state().phase === 'countdown'; i++) {
    const event = race.step({ x: 0, z: 0 }, { x: 0, z: 0 }, POSE, 1 / 60)
    if (event) events.push(event)
  }
  assert.deepEqual(events, ['count', 'count', 'count', 'go'])
  assert.equal(race.state().time, 0)
})

test('startlinjen direkt efter start räknas inte som varv eller miss', () => {
  const race = started()
  assert.equal(pass(race, START_GATE), null)
  assert.equal(race.state().lap, 1)
})

test('tre hela varv ger mål, rekord och mellantider', () => {
  const race = started()
  assert.equal(drive(race), 'finished')
  const { best, record } = race.state()
  assert.equal(record, true)
  assert.equal(best!.splits.length, LAPS * (CHECKPOINTS.length + 1))
  assert.equal(best!.time, best!.splits.at(-1))
})

test('mellantiden jämförs med rekordet, och ett sämre försök ersätter det inte', () => {
  const race = started()
  drive(race, 1)
  const best = race.state().best!
  race.restart()
  race.step({ x: 0, z: 0 }, { x: 0, z: 0 }, POSE, RACE.countdownSeconds)
  pass(race, CHECKPOINTS[0], 2)
  assert.equal(race.state().delta, 1)
  for (const gate of CHECKPOINTS.slice(1)) pass(race, gate, 2)
  pass(race, START_GATE, 2)
  drive(race, 2)
  assert.equal(race.state().best, best)
})

test('en missad kontroll gör att varvet körs om', () => {
  const race = started()
  pass(race, CHECKPOINTS[0])
  assert.equal(pass(race, START_GATE), 'missed')
  assert.equal(race.state().lap, 1)
  assert.equal(drive(race), 'finished')
  assert.equal(race.state().best!.splits.length, LAPS * (CHECKPOINTS.length + 1))
})

test('medaljer och tider', () => {
  const { gold, bronze } = OVAL.medals
  assert.equal(medalFor(OVAL, gold)!.name, 'Guld')
  assert.equal(medalFor(OVAL, gold + 0.01)!.name, 'Silver')
  assert.equal(medalFor(OVAL, bronze + 0.01), null)
  assert.equal(formatTime(65.4321), '1:05.43')
  assert.equal(formatDelta(-0.244), '−0.24')
})

test('rekordet kan sparas, läsas och spelas upp; trasig data ignoreras', (t) => {
  t.mock.method(console, 'warn', () => {})
  const race = started()
  drive(race)
  const run = race.state().best!
  assert.deepEqual(parseRun(JSON.stringify(run)), run)
  assert.equal(sampleAt(run, run.time + 1), null)
  assert.ok(sampleAt(run, run.time / 2))
  for (const bad of [null, '', 'inte json', 'null', '{}', '{"time":5,"splits":[],"samples":[[1],[2]]}']) {
    assert.equal(parseRun(bad), null, String(bad))
  }
})

test('start från menyn kan ha en längre nedräkning', () => {
  const race = createRace(START_GATE, CHECKPOINTS, LAPS)
  race.restart(5)
  let tones = 0
  for (let i = 0; i < 600 && race.state().phase === 'countdown'; i++) {
    if (race.step({ x: 0, z: 0 }, { x: 0, z: 0 }, POSE, 1 / 60) === 'count') tones++
  }
  assert.equal(tones, 5)
})

test('ett försök med labbvärden blir aldrig rekord', () => {
  let tuned = true
  const race = createRace(START_GATE, CHECKPOINTS, 1, null, () => !tuned)
  const finish = (): void => {
    race.restart(1)
    race.step({ x: 0, z: 0 }, { x: 0, z: 0 }, POSE, 1)
    for (const gate of [...CHECKPOINTS, START_GATE]) pass(race, gate)
  }
  finish()
  assert.equal(race.state().phase, 'finished')
  assert.equal(race.state().best, null)
  assert.equal(race.state().record, false)
  tuned = false
  finish()
  assert.ok(race.state().best)
})

test('mellantiderna mäts mot rivalen, men rekordet är det egna', () => {
  const race = started()
  const splits = Array<number>(100).fill(1000)
  race.chase({ name: 'Anna', run: { time: 1000, splits, samples: [] } })
  assert.equal(pass(race, CHECKPOINTS[0]), 'split')
  assert.equal(race.state().delta, 1 - 1000)
  race.restart()
  assert.equal(race.state().rival?.name, 'Anna')
  assert.equal(race.state().best, null)
  race.chase(null)
  assert.equal(race.state().rival, null)
})
