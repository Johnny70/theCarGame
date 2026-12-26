import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHASE_POSE, countdownPose, introPose } from '../src/cameraPose.ts'
import { CAMERA } from '../src/config.ts'

test('introt börjar och slutar bakom bilen i körläget', () => {
  for (const [progress, turns] of [[0, 0], [1, 1], [2, 1]]) {
    const pose = introPose(progress)
    assert.ok(Math.abs(pose.angle - CHASE_POSE.angle - turns * 2 * Math.PI) < 1e-9)
    assert.ok(Math.abs(pose.distance - CHASE_POSE.distance) < 1e-9)
    assert.ok(Math.abs(pose.height - CHASE_POSE.height) < 1e-9)
  }
})

test('halvvägs är kameran framför och nära bilen', () => {
  const pose = introPose(0.5)
  assert.ok(Math.abs(pose.angle - 2 * Math.PI) < 1e-9)
  assert.equal(pose.distance, CAMERA.introDistance)
})

test('kameran är på plats bakom bilen före "kör"', () => {
  const pose = countdownPose(5, CAMERA.settleSeconds)
  assert.ok(Math.abs(pose.distance - CHASE_POSE.distance) < 1e-9)
  assert.ok(Math.abs(pose.height - CHASE_POSE.height) < 1e-9)
  assert.ok(countdownPose(5, 3).distance < CHASE_POSE.distance)
})
