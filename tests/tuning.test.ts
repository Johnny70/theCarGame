import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CAR, DRIFT, ENGINE } from '../src/config.ts'
import { affects, apply, changes, clean, describe, PARAMS, TAP_PRESETS, withPreset } from '../src/tuning/params.ts'
import { parseLab } from '../src/tuning/store.ts'

afterEach(() => apply({}))

test('alla standardvärden ryms inom sina reglage', () => {
  for (const p of PARAMS) assert.ok(p.target[p.key] >= p.min && p.target[p.key] <= p.max, p.id)
  assert.equal(new Set(PARAMS.map((p) => p.id)).size, PARAMS.length)
})

test('ändringar slår igenom i spelets inställningar och går att ångra', () => {
  const angle = DRIFT.angle
  apply({ 'DRIFT.angle': 0.6 })
  assert.equal(DRIFT.angle, 0.6)
  assert.deepEqual(changes(), { 'DRIFT.angle': 0.6 })
  assert.match(describe(changes()), /DRIFT.angle = 0.6 \(var/)
  apply({})
  assert.equal(DRIFT.angle, angle)
  assert.deepEqual(changes(), {})
})

test('växellådan följer med toppfarten', () => {
  const gears = ENGINE.gearTops.length
  apply({ 'CAR.topSpeed': 100 })
  assert.equal(ENGINE.topSpeed, CAR.topSpeed)
  assert.equal(ENGINE.gearTops.at(-1), 100)
  assert.equal(ENGINE.gearTops.length, gears)
})

test('trasiga eller okända sparade värden hoppas över', () => {
  assert.deepEqual(clean({ 'DRIFT.angle': 99, 'CAR.grip': '3', okänd: 1, 'CAR.steerSpeed': 3 }), { 'CAR.steerSpeed': 3 })
  assert.deepEqual(parseLab('inte json').A, {})
  assert.equal(parseLab(JSON.stringify({ active: 'B', B: { 'CAR.grip': 4 } })).B['CAR.grip'], 4)
})

test('lägena för bromsnudden ryms i reglagen och rör inget annat', () => {
  for (const [name, values] of Object.entries(TAP_PRESETS)) assert.deepEqual(clean(values), values, name)
  const next = withPreset({ 'CAR.grip': 4, 'TAP_DRIFT.shake': 0.2 }, 'Tydlig')
  assert.equal(next['CAR.grip'], 4)
  assert.equal(next['TAP_DRIFT.shake'], undefined)
})

test('ändrade värden stoppar bara rekord i körsätt där de märks', () => {
  const tap = { 'TAP_DRIFT.angle': 0.12, 'TAP_DRIFT.turnRate': 0.85 }
  assert.equal(affects(tap, 'arcade'), false)
  assert.equal(affects(tap, 'classic'), true)
  assert.equal(affects({ 'ARCADE.turn': 2 }, 'arcade'), true)
  assert.equal(affects({ 'CAR.topSpeed': 99 }, 'arcade'), true)
  assert.equal(affects({}, 'arcade'), false)
})
