import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseRun, type Run } from '../src/ghost.ts'

const run: Run = { time: 1, splits: [], samples: [[0, 0, 0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 0, 0, 1]] }

test('rekordet minns vilken bil som satte det', () => {
  assert.equal(parseRun(JSON.stringify({ ...run, car: 'lotus78' }))?.car, 'lotus78')
})

test('äldre rekord utan bil, eller med trasigt värde, går fortfarande att läsa', () => {
  assert.equal(parseRun(JSON.stringify(run))?.car, undefined)
  assert.equal(parseRun(JSON.stringify({ ...run, car: 7 }))?.car, undefined)
  assert.equal(parseRun(JSON.stringify({ ...run, car: 7 }))?.time, 1)
})
