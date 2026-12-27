import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextButton } from '../src/menuNav.ts'

// Tre banor i rad, en fjärde under, och två breda knappar.
const BOXES = [
  { x: 50, y: 10 },
  { x: 150, y: 10 },
  { x: 250, y: 10 },
  { x: 150, y: 50 },
  { x: 150, y: 90 },
  { x: 150, y: 130 },
]

test('vänster och höger går inom raden och runt', () => {
  assert.equal(nextButton(BOXES, 0, 'right'), 1)
  assert.equal(nextButton(BOXES, 0, 'left'), 2)
  assert.equal(nextButton(BOXES, 4, 'right'), 4)
})

test('ned och upp byter rad till närmaste knapp', () => {
  assert.equal(nextButton(BOXES, 2, 'down'), 3)
  assert.equal(nextButton(BOXES, 3, 'down'), 4)
  assert.equal(nextButton(BOXES, 3, 'up'), 1)
})

test('rader går runt i ändarna', () => {
  assert.equal(nextButton(BOXES, 5, 'down'), 1)
  assert.equal(nextButton(BOXES, 1, 'up'), 5)
})
