import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DASHBOARD, GAUGES } from '../src/config.ts'
import { shiftLights } from '../src/dashboard.ts'
import { coldGauges, stepGauges } from '../src/gauges.ts'

test('växlingsljusen tänds i takt med varvet', () => {
  assert.equal(shiftLights(0), 0)
  assert.equal(shiftLights(DASHBOARD.lightsFull), DASHBOARD.lights)
  assert.ok(shiftLights(0.8) > shiftLights(0.7))
})

test('mätarna värms vid körning och tanken töms med gasen', () => {
  let gauges = coldGauges()
  for (let i = 0; i < 600; i++) gauges = stepGauges(gauges, 0.9, true, 10, 1, 0.1)
  assert.ok(gauges.water > 0.75 && gauges.pressure > 0.8)
  assert.ok(Math.abs(gauges.fuel - (1 - 60 / GAUGES.tankSeconds)) < 0.01)
  for (let i = 0; i < 3000; i++) gauges = stepGauges(gauges, 0, false, 0, 0, 0.1)
  assert.ok(gauges.water < GAUGES.cold + 0.05 && gauges.pressure < 0.01)
  assert.ok(stepGauges(gauges, 0, false, 0, 1, 1e6).fuel === 0)
})
