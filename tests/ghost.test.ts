import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGhostRecorder, type Ghost, parseGhost, type Pose, sampleAt } from '../src/ghost.ts'
import type { LapState } from '../src/lapTimer.ts'

const pose = (x: number): Pose => [x, 0, 0, 0, 0, 0, 1]
const lap = (current: number, last: number | null = null): LapState => ({
  running: true,
  current,
  last,
  best: null,
  passed: 0,
})

/** Kör ett varv som tar `time` sekunder och returnerar det nya spöket, om något. */
function drive(recorder: ReturnType<typeof createGhostRecorder>, time: number): Ghost | null {
  recorder.record('started', lap(0), pose(0))
  recorder.record(null, lap(time / 2), pose(5))
  return recorder.record('lap', lap(0, time), pose(10))
}

test('första varvet blir spöke, bara snabbare varv ersätter det', () => {
  const recorder = createGhostRecorder()
  assert.equal(drive(recorder, 10)?.time, 10)
  assert.equal(drive(recorder, 12), null)
  assert.equal(drive(recorder, 9)?.time, 9)
  assert.equal(recorder.best()?.time, 9)
})

test('ogiltiga och avbrutna varv sparas inte', () => {
  const recorder = createGhostRecorder()
  recorder.record('started', lap(0), pose(0))
  assert.equal(recorder.record('invalid', lap(0), pose(1)), null)
  recorder.reset()
  assert.equal(recorder.record('lap', lap(0, 5), pose(2)), null)
  assert.equal(recorder.best(), null)
})

test('uppspelningen interpolerar och slutar när spöket är i mål', () => {
  const recorder = createGhostRecorder()
  const ghost = drive(recorder, 10)!
  const middle = sampleAt(ghost, 7.5)!
  assert.equal(middle.from[1], 5)
  assert.equal(middle.to[1], 10)
  assert.equal(middle.alpha, 0.5)
  assert.equal(sampleAt(ghost, 10.1), null)
})

test('sparat spöke läses tillbaka, trasig data ignoreras', (t) => {
  t.mock.method(console, 'warn', () => {})
  const ghost = drive(createGhostRecorder(), 10)!
  assert.deepEqual(parseGhost(JSON.stringify(ghost)), ghost)
  const bad = [null, '', 'inte json', 'null', '{}', '{"time":-1,"samples":[]}', '{"time":5,"samples":[[1],[2]]}']
  for (const text of bad) assert.equal(parseGhost(text), null, String(text))
})
