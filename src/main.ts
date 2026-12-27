import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { createBarriers } from './barriers.ts'
import { createBarrierView } from './barrierView.ts'
import { type CarInput, createCar } from './car.ts'
import { countdownPose, menuPose } from './cameraPose.ts'
import { CARS, findCar } from './cars/index.ts'
import { createCarView } from './carView.ts'
import { createCheckpointView } from './checkpointView.ts'
import { createChaseCamera } from './chaseCamera.ts'
import { DRIFT, DRIFT_BOOST, ENGINE, EXPLOSION, GRAVITY, PEDAL_PRESSED, PHYSICS_STEP, RACE } from './config.ts'
import { createDriftBoost } from './driftBoost.ts'
import { createDriftMeter } from './driftMeter.ts'
import { createDrivetrain } from './drivetrain.ts'
import { createExplosion } from './explosion.ts'
import { createGhostView } from './ghostView.ts'
import { createInput } from './input.ts'
import { createMenu } from './menu.ts'
import { createMinimap } from './minimap.ts'
import { createMusic } from './music.ts'
import { createRace } from './race.ts'
import { createRaceHud } from './raceHud.ts'
import { loadRun, saveRun } from './records.ts'
import { createScenery } from './scenery.ts'
import { applySky, SKIES } from './sky.ts'
import { createSound } from './sound.ts'
import { createStartBoost } from './startBoost.ts'
import { createTachometer } from './tachometer.ts'
import { buildTrack } from './trackBuilder.ts'
import { findTrack } from './tracks.ts'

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

const layout = buildTrack(findTrack(new URLSearchParams(location.search).get('bana')))
const barriers = createBarriers(world, layout.walls)
const sky = SKIES[layout.def.sky]
sun.color.set(sky.sunColor)
const car = createCar(world, layout.start, (collider) => !barriers.isBarrier(collider))
const CAR_KEY = 'theCarGame.car'
let carModel = findCar(localStorage.getItem(CAR_KEY))
const [view, ghostView] = await Promise.all([
  createCarView(scene, car, renderer, carModel),
  createGhostView(scene),
  createScenery(scene, world, layout),
  createBarrierView(scene, layout.walls),
  createCheckpointView(scene, layout.checkpoints),
])
applySky(scene, sky, view.group)
const chase = createChaseCamera()

const carButton = document.querySelector('#menu-car')!
const showCar = (): void => {
  carButton.textContent = `Bil: ${carModel.name}`
}
showCar()
const soundButton = document.querySelector('#menu-sound')!
const engineButton = document.querySelector('#menu-engine')!
const musicButton = document.querySelector('#menu-music')!
const music = createMusic((enabled) => {
  musicButton.textContent = enabled ? 'Musik: på' : 'Musik: av'
})
const sound = createSound(
  (muted) => {
    soundButton.textContent = muted ? 'Ljud: av (M)' : 'Ljud: på (M)'
    music.setMuted(muted)
  },
  (name) => {
    engineButton.textContent = `Motor: ${name} (N)`
  },
)

const race = createRace(layout.finish, layout.checkpoints, layout.laps, loadRun(layout.def.id))
const raceHud = createRaceHud(layout.def)
// Bilen står stilla under nedräkningen och rullar ut efter mål.
const HELD: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: true }
const drivetrain = createDrivetrain()
const startBoost = createStartBoost()
const driftBoost = createDriftBoost()
const showDrift = createDriftMeter(document.querySelector<HTMLElement>('#drift')!)
const explosion = createExplosion(scene)
let exploded = false // en gång per försök
explosion.prepare(renderer, chase.camera)
const tachometer = createTachometer(document.querySelector<HTMLCanvasElement>('#tachometer')!)

const minimap = createMinimap(document.querySelector<HTMLCanvasElement>('#minimap')!, layout)
const heading = new THREE.Vector3()

let snapCamera = true
function placeAtStart(countdownSeconds?: number): void {
  car.reset()
  race.restart(countdownSeconds)
  startBoost.reset()
  driftBoost.reset()
  explosion.clear()
  exploded = false
  view.snap()
  snapCamera = true
}

// Kameraturen runt bilen hör till starter från menyn; R ska gå fort.
let showIntro = false
let started = false // ett lopp finns att fortsätta
let menuSeconds = 0

const menu = createMenu(layout.def, {
  start: () => {
    placeAtStart(RACE.introCountdownSeconds)
    showIntro = true
    started = true
    menu.close()
  },
  resume: () => menu.close(),
  toggleSound: sound.toggleMute,
  toggleMusic: music.toggle,
  nextEngine: sound.nextEngine,
  nextCar: () => {
    carModel = CARS[(CARS.indexOf(carModel) + 1) % CARS.length]
    localStorage.setItem(CAR_KEY, carModel.id)
    view.setModel(carModel)
    showCar()
  },
  // Sidan laddas om med den valda banan; då byggs allt från början.
  selectTrack: (id) => location.assign(`?bana=${encodeURIComponent(id)}`),
})
const openMenu = (): void => {
  menu.open(race.state().best?.time ?? null, started && race.state().phase !== 'finished')
}

const readInput = createInput({
  reset: () => {
    if (menu.isOpen()) return
    placeAtStart()
    showIntro = false
  },
  toggleSound: sound.toggleMute,
  nextEngine: sound.nextEngine,
  isMenuOpen: () => menu.isOpen(),
  menuMove: (step) => menu.move(step),
  menuSelect: () => menu.select(),
  toggleMenu: () => {
    if (!menu.isOpen()) openMenu()
    else if (started) menu.close()
  },
})
openMenu()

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
  const paused = menu.isOpen()
  accumulator = paused ? 0 : accumulator + dt
  menuSeconds += dt
  document.body.classList.toggle('menu-open', paused)
  music.setInMenu(paused)
  const input = readInput()
  while (accumulator >= PHYSICS_STEP) {
    const racing = race.state().phase === 'racing'
    car.update(racing ? input : HELD, PHYSICS_STEP)
    if (race.state().phase !== 'finished') {
      const { result, acceleration } = startBoost.step(racing, input.throttle > PEDAL_PRESSED, PHYSICS_STEP)
      car.push(acceleration, PHYSICS_STEP)
      if (result) raceHud.showStart(result)
      const sliding = racing && input.handbrake && input.throttle > PEDAL_PRESSED && car.slideAngle() > DRIFT_BOOST.angle
      const drift = driftBoost.step(sliding, input.handbrake, PHYSICS_STEP)
      car.push(drift.acceleration, PHYSICS_STEP)
      if (drift.released) sound.beep(660, 0.15)
    } else driftBoost.reset()
    const from = car.body.translation()
    const velocity = car.body.linvel()
    world.step()
    const hit = barriers.apply(car.body, velocity, PHYSICS_STEP)
    if (hit.touching) car.blockDrift(DRIFT.wallPause) // annars pressar driften in bilen i sargen
    if (hit.impact > DRIFT_BOOST.crashImpact) driftBoost.reset()
    if (hit.end && hit.impact >= EXPLOSION.minImpact && !exploded) {
      exploded = true
      explosion.trigger(car.body.translation())
      sound.boom()
      car.body.setLinvel({ x: 0, y: EXPLOSION.lift, z: 0 }, true)
      car.body.setAngvel({ x: -EXPLOSION.spin, y: EXPLOSION.spin / 2, z: EXPLOSION.spin / 3 }, true)
    }

    const p = car.body.translation()
    const q = car.body.rotation()
    const event = race.step(from, p, [p.x, p.y, p.z, q.x, q.y, q.z, q.w], PHYSICS_STEP)
    if (event === 'count') sound.beep(440, 0.25)
    if (event === 'go') sound.beep(880, 0.6)
    if (event === 'finished' && race.state().record) {
      const best = race.state().best!
      best.car = carModel.id // spöket ska se ut som bilen som satte tiden
      saveRun(layout.def.id, best)
    }
    raceHud.show(event, race.state())
    view.capture()
    accumulator -= PHYSICS_STEP
  }

  view.render(accumulator / PHYSICS_STEP)
  // Spöket ritas vid samma tidpunkt som bilen, ett delsteg efter fysiken.
  const state = race.state()
  const ghostTime = Math.max(state.time - PHYSICS_STEP + accumulator, 0)
  ghostView.render(state.best, state.phase === 'racing' ? ghostTime : null, carModel)
  let pose
  if (paused) pose = menuPose(menuSeconds)
  else if (showIntro && state.phase === 'countdown') pose = countdownPose(state.countdownTotal, state.countdown)
  chase.update(view.group, dt, snapCamera, pose, pose ? 0 : car.forwardSpeed())
  snapCamera = false

  if (!paused) explosion.update(dt)

  sun.position.copy(view.group.position).add(sunOffset)
  sun.target.position.copy(view.group.position)
  const speed = car.forwardSpeed()
  const atStart = state.phase === 'countdown' || (state.phase === 'racing' && startBoost.waiting())
  // Bromsen är gaspedal bara när den backar, så att inbromsning inte varvar motorn.
  const gas = input.throttle > PEDAL_PRESSED
  const pedal = gas || (input.brake > PEDAL_PRESSED && speed < ENGINE.stillSpeed)
  const engine = drivetrain(speed, pedal, dt, atStart)
  if (paused) Object.assign(engine, { running: false, rpm: 0 })
  raceHud.update(state, dt)
  showDrift(driftBoost.charge(), driftBoost.boosting())
  heading.set(0, 0, 1).applyQuaternion(view.group.quaternion)
  minimap.update(view.group.position.x, view.group.position.z, heading.x, heading.z)
  tachometer.update(engine, speed, dt)
  sound.update({
    speed: paused ? 0 : speed,
    slip: paused ? 0 : car.slipSpeed(),
    throttle: gas,
    engine,
  })
  renderer.render(scene, chase.camera)
})
