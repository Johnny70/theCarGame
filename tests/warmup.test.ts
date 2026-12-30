import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TYRES } from '../src/config.ts'
import { createWarmup, gripFor, warmupAdvice } from '../src/warmup.ts'

test('grönt ger bäst grepp, överkokt kostar', () => {
  assert.equal(gripFor(0), 1)
  assert.equal(gripFor((TYRES.greenFrom + TYRES.greenTo) / 2), TYRES.bestGrip)
  assert.equal(gripFor(1), TYRES.cookedGrip)
})

test('gas och rattviftningar som håller det gröna avslutar i förtid', () => {
  const warmup = createWarmup()
  warmup.start()
  let done = false
  let time = 0
  let side = 1
  while (!done && time < TYRES.limitSeconds) {
    if (warmup.front() < TYRES.greenFrom) side = -side
    done = warmup.step(warmup.rear() < TYRES.greenFrom + 0.05 ? 1 : 0, side * (warmup.front() < TYRES.greenFrom ? 1 : 0), 0.1)
    time += 0.1
  }
  assert.ok(done && time < TYRES.limitSeconds, `${time}`)
  assert.equal(warmup.grip(), TYRES.bestGrip)
})

test('gasen i botten hela tiden kokar bakdäcken, och tiden tar slut', () => {
  const warmup = createWarmup()
  warmup.start()
  let done = false
  for (let i = 0; i <= TYRES.limitSeconds * 10 && !done; i++) done = warmup.step(1, 0, 0.1)
  assert.ok(done)
  assert.equal(warmup.rear(), 1)
  assert.equal(warmup.grip(), (gripFor(0) + TYRES.cookedGrip) / 2)
})

test('avbruten värmning ger kalla däck', () => {
  const warmup = createWarmup()
  warmup.start()
  warmup.step(1, 1, 1)
  warmup.cancel()
  assert.equal(warmup.active(), false)
  assert.equal(warmup.grip(), 1)
})

test('den som följer råden hinner få båda axlarna gröna, även med lite reaktionstid', () => {
  const warmup = createWarmup()
  warmup.start()
  const dt = 1 / 60
  const seen: ReturnType<typeof warmupAdvice>[] = []
  let side = 1
  for (let frame = 0; warmup.active(); frame++) {
    seen.push(warmupAdvice(warmup.front(), warmup.rear()))
    const advice = seen[Math.max(seen.length - 13, 0)] // 0,2 sekunder efter
    if (frame % 12 === 0) side = -side // fem viftningar i sekunden
    warmup.step(advice.rear === 'GASA!' ? 1 : 0, advice.front === 'VIFTA!' ? side : 0, dt)
  }
  assert.ok(warmup.secondsLeft() > 0, 'klar före tidsgränsen')
  assert.ok(warmup.grip() > 1.2, `fullt grepp, fick ${warmup.grip()}`)
})
