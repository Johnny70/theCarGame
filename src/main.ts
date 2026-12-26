import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { createBarriers } from './barriers.ts'
import { createBarrierView } from './barrierView.ts'
import { createCar } from './car.ts'
import { createCarView } from './carView.ts'
import { createChaseCamera } from './chaseCamera.ts'
import { GRAVITY, PHYSICS_STEP } from './config.ts'
import { createDrivetrain } from './drivetrain.ts'
import { createGhostRecorder } from './ghost.ts'
import { createGhostView } from './ghostView.ts'
import { createInput } from './input.ts'
import { createLapHud } from './lapHud.ts'
import { createLapTimer } from './lapTimer.ts'
import { loadBest, loadGhost, saveBest, saveGhost } from './records.ts'
import { createScenery } from './scenery.ts'
import { createSound } from './sound.ts'
import { createTachometer } from './tachometer.ts'
import { CHECKPOINTS, START_GATE } from './track.ts'

await RAPIER.init()
const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
world.timestep = PHYSICS_STEP

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = true
document.querySelector('#app')!.append(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x9fd4ff)
scene.fog = new THREE.Fog(0x9fd4ff, 120, 400)

const sunOffset = new THREE.Vector3(20, 40, 10)
const sun = new THREE.DirectionalLight(0xffffff, 2)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 100 })
scene.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0x557755, 1.5))

const barriers = createBarriers(world)
const car = createCar(world, (collider) => !barriers.isBarrier(collider))
const [view, ghostView] = await Promise.all([
  createCarView(scene, car),
  createGhostView(scene),
  createScenery(scene, world),
  createBarrierView(scene),
])
const chase = createChaseCamera()

const soundHint = document.querySelector('#sound-hint')!
const engineHint = document.querySelector('#engine-hint')!
const sound = createSound(
  (muted) => {
    soundHint.textContent = muted ? 'M: ljud på' : 'M: ljud av'
  },
  (name) => {
    engineHint.textContent = `N: byt motor (${name})`
  },
)

const laps = createLapTimer(START_GATE, CHECKPOINTS, loadBest())
const lapHud = createLapHud()
const ghost = createGhostRecorder(loadGhost())
const drivetrain = createDrivetrain()
const tachometer = createTachometer(document.querySelector<HTMLCanvasElement>('#tachometer')!)

let snapCamera = true
const readInput = createInput({
  reset: () => {
    car.reset()
    laps.reset()
    ghost.reset()
    view.snap()
    snapCamera = true
  },
  toggleSound: sound.toggleMute,
  nextEngine: sound.nextEngine,
})

addEventListener('resize', () => {
  chase.camera.aspect = innerWidth / innerHeight
  chase.camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
})

const timer = new THREE.Timer()
timer.connect(document)
let accumulator = 0

renderer.setAnimationLoop((time) => {
  timer.update(time)
  const dt = Math.min(timer.getDelta(), 0.1)

  // Fast tidssteg: samma körning oavsett bildfrekvens.
  accumulator += dt
  const input = readInput()
  while (accumulator >= PHYSICS_STEP) {
    car.update(input, PHYSICS_STEP)
    const from = car.body.translation()
    const velocity = car.body.linvel()
    world.step()
    barriers.apply(car.body, velocity, PHYSICS_STEP)
    const event = laps.step(from, car.body.translation(), PHYSICS_STEP)
    if (event === 'record') saveBest(laps.state().best!)
    lapHud.show(event)
    const p = car.body.translation()
    const q = car.body.rotation()
    const improved = ghost.record(event, laps.state(), [p.x, p.y, p.z, q.x, q.y, q.z, q.w])
    if (improved) saveGhost(improved)
    view.capture()
    accumulator -= PHYSICS_STEP
  }

  view.render(accumulator / PHYSICS_STEP)
  // Spöket ritas vid samma tidpunkt som bilen, ett delsteg efter fysiken.
  const lap = laps.state()
  const lapTime = lap.current - PHYSICS_STEP + accumulator
  ghostView.render(ghost.best(), lap.running ? Math.max(lapTime, 0) : null)
  chase.update(view.group, dt, snapCamera)
  snapCamera = false

  sun.position.copy(view.group.position).add(sunOffset)
  sun.target.position.copy(view.group.position)
  const speed = car.forwardSpeed()
  const engine = drivetrain(speed, input.throttle || input.brake, dt)
  lapHud.update(laps.state(), CHECKPOINTS.length, dt)
  tachometer.update(engine, speed, dt)
  sound.update({ speed, slip: car.slipSpeed(), throttle: input.throttle, engine })
  renderer.render(scene, chase.camera)
})
