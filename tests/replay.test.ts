import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { BARRIER_OFFSET, buildTrack } from '../src/trackBuilder.ts'
import { CAMERAS, directed, frame, SHOT_SECONDS, tvCameras } from '../src/replayCameras.ts'
import { createRace } from '../src/race.ts'
import { TRACKS } from '../src/tracks.ts'

test('tv-kamerorna står utanför sargen', () => {
  const { path } = buildTrack(TRACKS[0])
  for (const camera of tvCameras(path)) {
    const nearest = Math.min(...path.map((p) => Math.hypot(p.x - camera.x, p.z - camera.z)))
    assert.ok(nearest > BARRIER_OFFSET, `${nearest.toFixed(1)} m`)
  }
})

test('regin växlar vinkel, ett eget val ligger kvar', () => {
  assert.notEqual(directed('auto', 0), directed('auto', SHOT_SECONDS))
  assert.equal(directed('helicopter', SHOT_SECONDS), 'helicopter')
})

test('alla vinklar tittar mot bilen, även när den är upp och ner', () => {
  const car = new Vector3(5, 20, 5)
  const upsideDown = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI)
  const cameras = tvCameras(buildTrack(TRACKS[0]).path)
  const onboard = frame('onboard', car, upsideDown, new Vector3(0, 0, 1), cameras)
  assert.ok(onboard.eye.distanceTo(car) < 4 && onboard.up.y < -0.99, 'ombordkameran följer med runt')
  for (const angle of CAMERAS.filter((c) => c !== 'auto' && c !== 'onboard')) {
    const shot = frame(angle, car, upsideDown, new Vector3(0, 0, 1), cameras)
    const towards = car.clone().sub(shot.eye).normalize()
    assert.ok(shot.look.clone().sub(shot.eye).normalize().dot(towards) > 0.8, angle)
  }
})

test('reprisen finns först när man gått i mål', () => {
  const finish = { x: 0, z: 10, dx: 0, dz: 1, halfWidth: 5 }
  const race = createRace(finish, [{ ...finish, z: 5 }], 1)
  race.restart(0.1)
  const pose: [number, number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0, 1]
  race.step({ x: 0, z: 0 }, { x: 0, z: 0 }, pose, 0.2)
  assert.equal(race.recording(), null)
  race.step({ x: 0, z: 0 }, { x: 0, z: 6 }, pose, 0.5)
  race.step({ x: 0, z: 6 }, { x: 0, z: 11 }, pose, 0.5)
  const run = race.recording()
  assert.ok(run && run.samples.length > 1 && run.time > 0)
})
