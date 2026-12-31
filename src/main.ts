import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { type CarInput, type DriftStyle } from './car.ts'
import { countdownPose, menuPose, WARMUP_POSE } from './cameraPose.ts'
import { CARS, findCar } from './cars/index.ts'
import { createCarView } from './carView.ts'
import { createChaseCamera } from './chaseCamera.ts'
import { DRIFT, DRIFT_BOOST, ENGINE, EXPLOSION, LEADERBOARD, PEDAL_PRESSED, PHYSICS_STEP, RACE, SPARKS, SKID, SMOKE, TAP_DRIFT, TYRES } from './config.ts'
import { createDriftBoost } from './driftBoost.ts'
import { createDashboard } from './dashboard.ts'
import { createDriftMeter } from './driftMeter.ts'
import { createDrivetrain } from './drivetrain.ts'
import { createExplosion } from './explosion.ts'
import { createGhostView } from './ghostView.ts'
import { createInput } from './input.ts'
import { compactRun, createLeaderboard } from './leaderboard.ts'
import { type Board, createLeaderboardView } from './leaderboardView.ts'
import { createTouch, isTouchDevice } from './touch.ts'
import { createQuality, LEVELS } from './quality.ts'
import { viewSize } from './viewport.ts'
import { createMenu } from './menu.ts'
import { createMusic } from './music.ts'
import { loadRun, saveRun } from './records.ts'
import { applySky, SKIES } from './sky.ts'
import { loopVantage } from './loop.ts'
import { createReplay } from './replay.ts'
import { createSound } from './sound.ts'
import { createStage } from './stage.ts'
import { createStartBoost } from './startBoost.ts'
import { createSkidMarks } from './skidMarks.ts'
import { createSparks } from './sparks.ts'
import { createSplash } from './splash.ts'
import { createScreen } from './screen.ts'
import { createAnalog } from './analog.ts'
import { createSmoke } from './smoke.ts'
import { createWarmup } from './warmup.ts'
import { createWarmupView } from './warmupView.ts'
import { createTachometer } from './tachometer.ts'
import { findTrack } from './tracks.ts'

await RAPIER.init()

const renderer = new THREE.WebGLRenderer({ antialias: true })
const mobile = isTouchDevice()
// Telefoner får lägre upplösning och enklare skuggor.
const fullRatio = Math.min(devicePixelRatio, mobile ? 1.5 : 2)
const fullShadow = mobile ? 1024 : 2048
renderer.setPixelRatio(fullRatio)
renderer.setSize(...viewSize())
renderer.shadowMap.enabled = true
document.querySelector('#app')!.append(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x9fd4ff)
scene.fog = new THREE.Fog(0x9fd4ff, 120, 400)

const sunOffset = new THREE.Vector3(20, 40, 10)
const sun = new THREE.DirectionalLight(0xffffff, 2)
sun.castShadow = true
sun.shadow.mapSize.setScalar(fullShadow)
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 100 })
scene.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0x557755, 1.5))

const CAR_KEY = 'theCarGame.car'
let carModel = findCar(localStorage.getItem(CAR_KEY))

// Labbpanelen finns bara i utvecklingsläget och följer inte med i bygget.
const lab = import.meta.env.DEV ? (await import('./tuning/panel.ts')).createTuningPanel() : null
let tuned = false // har försöket körts med ändrade värden?
const recordable = (): boolean => !tuned

const TRACK_KEY = 'theCarGame.track'
// Adressens ?bana går före den senast valda.
const firstTrack = new URLSearchParams(location.search).get('bana') ?? localStorage.getItem(TRACK_KEY)
let stage = await createStage(findTrack(firstTrack), recordable)
const view = await createCarView(scene, stage.car, renderer, carModel)
const ghostView = createGhostView(scene)

/** Lägger in banans grafik och anpassar himmel och solljus. */
function showStage(): void {
  scene.add(stage.group)
  const sky = SKIES[stage.layout.def.sky]
  sun.color.set(sky.sunColor)
  applySky(scene, sky, view.group)
}
showStage()
const chase = createChaseCamera()

const carButton = document.querySelector('#menu-car')!
const showCar = (): void => {
  carButton.textContent = `Bil: ${carModel.name}`
}
showCar()
const soundButton = document.querySelector('#menu-sound')!
const musicButton = document.querySelector('#menu-music')!
const music = createMusic((enabled) => {
  musicButton.textContent = enabled ? 'Musik: på' : 'Musik: av'
})
const sound = createSound(
  (muted) => {
    soundButton.textContent = muted ? 'Ljud: av (M)' : 'Ljud: på (M)'
    music.setMuted(muted)
  },
  carModel.engine,
)

// Bilen står stilla under nedräkningen och rullar ut efter mål.
const HELD: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: true }
const drivetrain = createDrivetrain()
const startBoost = createStartBoost()
const tyres = createWarmup() // värmen sitter kvar mellan försöken tills man byter bil
const showWarmup = createWarmupView(document.querySelector<HTMLElement>('#warmup')!)
const smoke = createSmoke(scene)
const skidMarks = createSkidMarks(scene)
const sparks = createSparks(scene)
const carried = new THREE.Vector3()
let sparksDue = 0
let kartLevel = 0 // för att pipa när ett nytt turbosteg nås
let kartBoosting = false

const DRIFT_KEY = 'theCarGame.slide' // nytt namn, så att alla börjar på den enkla
const DRIFT_STYLES = { auto: 'Enkel', arcade: 'Arkad', kart: 'Kart', classic: 'Klassisk' } satisfies Record<DriftStyle, string>
const DRIFT_ORDER = Object.keys(DRIFT_STYLES) as DriftStyle[]
let driftStyle = DRIFT_ORDER.find((style) => style === localStorage.getItem(DRIFT_KEY)) ?? 'arcade'
const driftButton = document.querySelector<HTMLElement>('#menu-drift')!
const showDriftStyle = (): void => {
  driftButton.textContent = `Körsätt: ${DRIFT_STYLES[driftStyle]}`
}
showDriftStyle()
// Arkadkörningen har egna rekord; dess tider går inte att jämföra med de andra.
const recordId = (): string => stage.layout.def.id + (driftStyle === 'arcade' ? '.arcade' : '')
const loadRecord = (): void => stage.race.load(loadRun(recordId()))
loadRecord()
const wheelPosition = new THREE.Vector3()
let burnoutSpin = 0
let smokeDue = 0 // puffar att släppa ut
const driftBoost = createDriftBoost()
const showDrift = createDriftMeter(document.querySelector<HTMLElement>('#drift')!)
const explosion = createExplosion(scene)
let exploded = false // en gång per försök
explosion.prepare(renderer, chase.camera)
const tachometer = createTachometer(document.querySelector<HTMLCanvasElement>('#tachometer')!)

const heading = new THREE.Vector3()
const dashboard = createDashboard(document.querySelector<HTMLElement>('#hud')!, {
  sound: sound.toggleMute,
  music: music.toggle,
  pops: sound.togglePops,
  restart: () => restart(),
  menu: () => openMenu(),
})
let previousSpeed = 0

let snapCamera = true
let airSeconds = 0 // hur länge hjulen varit i luften
const SETTLE_STEPS = 30
function placeAtStart(countdownSeconds?: number): void {
  topList?.clearResult()
  stage.car.reset()
  stage.loop?.cancel()
  replay.stop()
  stage.race.restart(countdownSeconds)
  startBoost.reset()
  driftBoost.reset()
  tuned = false
  explosion.clear()
  smoke.clear()
  sparks.clear()
  exploded = false
  // Menyn kör ingen fysik, så fjädringen får sätta sig här. Annars ritas bilen i luften.
  for (let i = 0; i < SETTLE_STEPS; i++) {
    stage.car.update(HELD, PHYSICS_STEP)
    stage.world.step()
  }
  view.snap()
  snapCamera = true
  airSeconds = 0
}

// Kameraturen runt bilen hör till starter från menyn; R ska gå fort.
let showIntro = false
let started = false // ett lopp finns att fortsätta
let menuSeconds = 0

let loadingTrack = false
async function selectTrack(id: string): Promise<void> {
  if (loadingTrack || id === stage.layout.def.id) return
  loadingTrack = true
  try {
    const next = await createStage(findTrack(id), recordable)
    stage.dispose()
    stage = next
    localStorage.setItem(TRACK_KEY, id)
    loadRecord() // det nya loppet har ingen rival
    showStage()
    view.setCar(stage.car)
    skidMarks.clear() // gummit hör till den förra banan
    placeAtStart()
    started = showIntro = false
    history.replaceState(null, '', `?bana=${encodeURIComponent(id)}`) // så att omladdning behåller banan
    menu.setTrack(stage.layout.def)
    openMenu()
  } catch (error) {
    console.error(`Kunde inte byta till banan ${id}`, error)
  } finally {
    loadingTrack = false
  }
}

const screen = createScreen(
  document.querySelector<HTMLElement>('#menu-picture')!,
  document.querySelector<HTMLElement>('#menu-static')!,
)
const analog = createAnalog(renderer)

const replay = createReplay(document.querySelector<HTMLElement>('#replay')!)
/** Visar det senaste loppet igen, om man gått i mål. */
function watchReplay(): void {
  const run = stage.race.recording()
  if (!run || replay.active() || menu.isOpen()) return
  // Annars hänger rök och skräp stilla i luften genom hela reprisen.
  explosion.clear()
  smoke.clear()
  sparks.clear()
  replay.start(run, stage.layout)
  ;(document.activeElement as HTMLElement | null)?.blur()
}
function closeReplay(): void {
  replay.stop()
  view.snap()
  snapCamera = true
}
const onReplayClick = (id: string, action: () => void): void => {
  document.getElementById(id)!.addEventListener('click', (event) => {
    action()
    ;(event.currentTarget as HTMLElement).blur() // så att mellanslag inte trycker igen
  })
}
onReplayClick('result-replay', watchReplay)
onReplayClick('replay-prev', () => replay.nextCamera(-1))
onReplayClick('replay-next', () => replay.nextCamera(1))
onReplayClick('replay-close', closeReplay)

function startRace(): void {
  placeAtStart(RACE.introCountdownSeconds)
  showIntro = true
  started = true
  menu.close()
}
const menu = createMenu(stage.layout.def, {
  start: startRace,
  resume: () => menu.close(),
  toggleSound: sound.toggleMute,
  toggleMusic: music.toggle,
  nextPicture: () => screen.nextPicture(),
  toggleStatic: () => screen.toggleStatic(),
  nextCar: () => {
    carModel = CARS[(CARS.indexOf(carModel) + 1) % CARS.length]
    localStorage.setItem(CAR_KEY, carModel.id)
    view.setModel(carModel)
    sound.setEngine(carModel.engine)
    tyres.reset() // ny bil, kalla däck
    showCar()
  },
  selectTrack: (id) => void selectTrack(id),
  nextDriftStyle: () => {
    driftStyle = DRIFT_ORDER[(DRIFT_ORDER.indexOf(driftStyle) + 1) % DRIFT_ORDER.length]
    localStorage.setItem(DRIFT_KEY, driftStyle)
    showDriftStyle()
    loadRecord()
    stage.race.chase(null) // andra körsätt har en annan topplista
    menu.setBest(stage.race.state().best?.time ?? null)
    if (started) tuned = true // ett påbörjat försök med två körsätt räknas inte
  },
  warmTyres: () => {
    placeAtStart()
    showIntro = false
    started = true
    smoke.clear()
    tyres.start()
    menu.close()
  },
})
const currentBoard = (): Board => {
  const { best } = stage.race.state()
  return {
    id: stage.layout.def.id + (driftStyle === 'arcade' ? '.arcade' : ''),
    title: `${stage.layout.def.name} · ${driftStyle === 'arcade' ? DRIFT_STYLES.arcade : 'övriga körsätt'}`,
    own: best && { ...best, car: best.car ?? carModel.id },
  }
}
const leaderboardUrl: string = import.meta.env.VITE_LEADERBOARD_URL ?? LEADERBOARD.url
const topList = leaderboardUrl
  ? createLeaderboardView(createLeaderboard(leaderboardUrl, import.meta.env.VITE_LEADERBOARD_KEY ?? LEADERBOARD.key), {
      board: currentBoard,
      rival: () => stage.race.state().rival,
      race: (rival) => {
        stage.race.chase(rival)
        startRace()
      },
      focus: (button) => menu.focus(button),
    })
  : null
const openMenu = (): void => {
  topList?.close()
  const { phase, best } = stage.race.state()
  menu.open(best?.time ?? null, started && phase !== 'finished')
}

function restart(): void {
  if (menu.isOpen()) return
  placeAtStart()
  showIntro = false
}

const readInput = createInput({
  splashVisible: () => splash.visible(),
  closeSplash: () => splash.close(),
  reset: restart,
  // "Valfri tangent" på startskärmen får inte råka stänga av ljudet.
  toggleSound: () => {
    if (!splash.visible()) sound.toggleMute()
  },
  isMenuOpen: () => menu.isOpen(),
  menuMove: (direction) => menu.move(direction),
  menuSelect: () => menu.select(),
  isReplaying: () => replay.active(),
  watchReplay,
  closeReplay,
  replayCamera: (by) => replay.nextCamera(by),
  toggleLab: () => lab?.toggle(),
  compareLab: () => lab?.compare(),
  toggleMenu: () => {
    if (!menu.isOpen()) openMenu()
    else if (topList?.isOpen()) topList.close() // Esc och B backar ett steg
    else if (started) menu.close()
  },
})
openMenu()
// Ingen knapp är markerad bakom startskärmen; menyn öppnas på nytt när den försvinner.
;(document.activeElement as HTMLElement).blur()
function resize(): void {
  const [width, height] = viewSize()
  chase.camera.aspect = width / height
  chase.camera.updateProjectionMatrix()
  renderer.setSize(width, height)
}
addEventListener('resize', resize)
const touch = mobile
  ? createTouch({
      resized: resize,
      toggleMenu: () => {
        if (!menu.isOpen()) openMenu()
        else if (started) menu.close()
      },
      restart,
    })
  : null
const splash = createSplash(document.querySelector<HTMLElement>('#splash')!, openMenu)


// Webbläsaren startar inte ljudet av en knapp på handkontrollen.
const soundHint = document.querySelector<HTMLElement>('#sound-hint')!

const timer = new THREE.Timer()
timer.connect(document)
let accumulator = 0

const quality = createQuality()
function applyQuality(step: number): void {
  const { scale, shadow } = LEVELS[step]
  renderer.setPixelRatio(fullRatio * scale)
  resize()
  sun.castShadow = shadow > 0
  if (shadow > 0) sun.shadow.mapSize.setScalar(Math.min(shadow, fullShadow))
  sun.shadow.map?.dispose() // byggs om i den nya storleken
  sun.shadow.map = null
  console.info(`Bildkvalitet: steg ${step} av ${LEVELS.length - 1}`)
}

placeAtStart() // även bilen bakom den första menyn ska stå på marken
renderer.setAnimationLoop((time) => {
  timer.update(time)
  const dt = Math.min(timer.getDelta(), 0.1)

  // Läses före pausen: ett tryck på kontrollen kan stänga menyn, och det ska gälla direkt.
  const raw = readInput()
  const input = touch ? touch.drive(raw, stage.race.state().phase === 'racing' && !menu.isOpen()) : raw
  // Fast tidssteg: samma körning oavsett bildfrekvens.
  const paused = menu.isOpen()
  // Mäts bara under körning; menyn säger inget om hur loppet flyter.
  const step = paused ? null : quality(timer.getDelta())
  if (step !== null) applyQuality(step)
  accumulator = paused ? 0 : accumulator + dt
  menuSeconds += dt
  document.body.classList.toggle('menu-open', paused)
  music.setInMenu(paused)
  if (paused) tyres.cancel()
  if (tyres.step(input.throttle, input.steer, dt)) {
    sound.beep(tyres.grip() > 1 ? 1320 : 220, 0.3)
    placeAtStart() // rakt in i nedräkningen
  }
  soundHint.hidden = !sound.blocked()
  const { car, race, world, barriers, raceHud, layout, minimap, loop } = stage
  const shown = paused ? null : replay.step(dt)
  if (shown) {
    accumulator = 0
    view.replay(shown.position, shown.rotation, shown.speed * dt)
    ghostView.render(null, null, carModel)
    replay.aim(chase.camera)
    sun.position.copy(shown.position).add(sunOffset)
    sun.target.position.copy(shown.position)
    sound.update({ speed: shown.speed, slip: 0, throttle: true, engine: drivetrain(shown.speed, true, dt, false, false) })
    renderer.render(scene, chase.camera)
    if (screen.disturbed()) analog(time / 1000)
    return
  }
  while (accumulator >= PHYSICS_STEP) {
    if (tyres.active()) {
      // Bilen står kvar och loppet väntar medan däcken värms.
      car.update(HELD, PHYSICS_STEP)
      world.step()
      view.capture()
      accumulator -= PHYSICS_STEP
      continue
    }
    const racing = race.state().phase === 'racing'
    car.setTyres(tyres.grip())
    car.setDriftStyle(driftStyle)
    // På rälsen i loopen styr varken förare eller fysik.
    if (!loop?.active()) car.update(racing ? input : HELD, PHYSICS_STEP)
    if (race.state().phase !== 'finished') {
      const { result, acceleration } = startBoost.step(racing, input.throttle > PEDAL_PRESSED, PHYSICS_STEP)
      car.push(acceleration, PHYSICS_STEP)
      if (result) raceHud.showStart(result)
      const sliding = driftStyle === 'classic' && racing && input.handbrake && input.throttle > PEDAL_PRESSED && car.slideAngle() > DRIFT_BOOST.angle
      const drift = driftBoost.step(sliding, input.handbrake, PHYSICS_STEP)
      car.push(drift.acceleration, PHYSICS_STEP)
      if (drift.released) sound.beep(660, 0.15)
    } else driftBoost.reset()
    const from = car.body.translation()
    const velocity = car.body.linvel()
    world.step()
    if (loop && race.state().phase !== 'countdown' && loop.step(car.body, from, PHYSICS_STEP) === 'short') raceHud.warn('Mer fart!')
    const hit = loop?.active() ? { touching: false, impact: 0, end: false } : barriers.apply(car.body, velocity, PHYSICS_STEP)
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
    if (lab?.modified(driftStyle)) tuned = true
    const event = race.step(from, p, [p.x, p.y, p.z, q.x, q.y, q.z, q.w], PHYSICS_STEP)
    if (event === 'count') sound.beep(440, 0.25)
    if (event === 'go') sound.beep(880, 0.6)
    if (event === 'finished' && race.state().record) {
      const best = race.state().best!
      best.car = carModel.id // spöket ska se ut som bilen som satte tiden
      saveRun(recordId(), { ...best, samples: compactRun(best).samples }) // färre decimaler får plats
    }
    if (event === 'finished' && tuned) {
      topList?.refused(lab?.modified(driftStyle) ? 'körvärden är ändrade i labbet (T, Återställ till standard)' : 'körsättet byttes under loppet')
    } else if (event === 'finished') topList?.finished(currentBoard())
    raceHud.show(event, race.state())
    view.capture()
    accumulator -= PHYSICS_STEP
  }

  const tap = paused ? 0 : car.tapAmount()
  const warming = tyres.active()
  burnoutSpin += warming ? input.throttle * dt * 60 : 0
  view.render(
    accumulator / PHYSICS_STEP,
    tap,
    warming ? { spin: burnoutSpin, steer: input.steer, shake: input.throttle * 0.04 } : undefined,
  )
  showWarmup(tyres)
  // Spöket ritas vid samma tidpunkt som bilen, ett delsteg efter fysiken.
  const state = race.state()
  const ghostTime = Math.max(state.time - PHYSICS_STEP + accumulator, 0)
  ghostView.render(state.rival?.run ?? state.best, state.phase === 'racing' ? ghostTime : null, carModel)
  let pose
  if (paused) pose = menuPose(menuSeconds)
  else if (warming) pose = WARMUP_POSE
  else if (showIntro && state.phase === 'countdown') pose = countdownPose(state.countdownTotal, state.countdown)
  const looping = !paused && loop?.active() ? layout.loop : null
  chase.update(view.group, dt, snapCamera, pose, pose ? 0 : car.forwardSpeed(), pose ? 0 : tap, looping ? loopVantage(looping) : undefined)
  snapCamera = false

  if (!paused) explosion.update(dt)

  sun.position.copy(view.group.position).add(sunOffset)
  sun.target.position.copy(view.group.position)
  const speed = car.forwardSpeed()
  const neutral = warming || state.phase === 'countdown' || state.phase === 'finished' || (state.phase === 'racing' && startBoost.waiting())
  // Bromsen är gaspedal bara när den backar, så att inbromsning inte varvar motorn.
  const gas = input.throttle > PEDAL_PRESSED
  const pedal = gas || (input.brake > PEDAL_PRESSED && speed < ENGINE.stillSpeed)
  const engine = drivetrain(speed, pedal, dt, neutral, car.airborne())
  if (paused) Object.assign(engine, { running: false, rpm: 0 })
  raceHud.update(state, dt)
  const { kart } = car
  if (driftStyle === 'kart') showDrift(kart.charge(), kart.boost() > 0, kart.level())
  else showDrift(driftBoost.charge(), driftBoost.boosting())
  if (kart.level() > kartLevel) sound.beep(520 + 220 * kart.level(), 0.08)
  if (kart.boost() > 0 && !kartBoosting) sound.beep(660, 0.25)
  kartLevel = kart.level()
  kartBoosting = kart.boost() > 0
  lab?.update({ speed, slide: car.slideAngle(), charge: driftBoost.charge(), style: driftStyle })
  heading.set(0, 0, 1).applyQuaternion(view.group.quaternion)
  minimap.update(view.group.position.x, view.group.position.z, heading.x, heading.z)
  tachometer.update(engine, speed, dt)
  const forwards = dt > 0 && !paused ? (speed - previousSpeed) / dt : 0
  previousSpeed = speed
  const arcadeSlide = driftStyle === 'arcade' && car.slideAngle() > DRIFT_BOOST.angle
  dashboard(
    {
      rpm: engine.rpm,
      running: engine.running,
      speed,
      throttle: paused ? 0 : input.throttle,
      brake: paused ? 0 : input.brake,
      steer: paused ? 0 : input.steer,
      muted: sound.muted(),
      pops: sound.popsEnabled(),
      warmTyres: tyres.grip() > 1,
      airborne: !paused && car.airborne(),
      sliding: tap !== 0 || car.kart.direction() !== 0 || arcadeSlide || (input.handbrake && car.slideAngle() > DRIFT_BOOST.angle),
      popping: sound.popping(),
      music: music.playing(),
      sideways: paused ? 0 : car.body.angvel().y * speed,
      forwards,
    },
    dt,
  )
  sound.update({
    speed: paused ? 0 : speed,
    slip: paused ? 0 : warming ? input.throttle * 12 : car.slipSpeed() * (1 + (TAP_DRIFT.screech - 1) * Math.abs(tap)),
    throttle: gas,
    engine,
  })
  // Rök när bakdäcken spinner eller sladdar.
  const launching = state.phase === 'racing' && input.throttle > 0.9 && speed < SMOKE.launchSpeed
  const sliding = tap !== 0 || car.kart.direction() !== 0 || arcadeSlide || (driftStyle === 'classic' && input.handbrake && car.slideAngle() > DRIFT_BOOST.angle)
  const smoking = !paused && !loop?.active() && !car.airborne() && (warming ? input.throttle > PEDAL_PRESSED : launching || sliding)
  smokeDue = smoking ? smokeDue + SMOKE.perSecond * dt : 0
  for (; smokeDue >= 1; smokeDue--) {
    for (const side of [1, -1]) smoke.puff(view.rearWheel(side, wheelPosition), warming && tyres.rear() > TYRES.greenTo)
  }
  if (!paused) {
    if (car.airborne()) airSeconds += dt
    else {
      // En snabb rökpuff när bilen slår i backen.
      if (airSeconds > SMOKE.landingAirSeconds) {
        for (let i = 0; i < SMOKE.landingPuffs; i++) {
          for (const side of [1, -1]) {
            view.rearWheel(side, wheelPosition).x += (Math.random() - 0.5) * 2
            wheelPosition.z += (Math.random() - 0.5) * 2
            smoke.puff(wheelPosition)
          }
        }
      }
      airSeconds = 0
    }
    smoke.update(dt)
  }
  sparksDue = !paused && car.kart.level() > 0 ? sparksDue + SPARKS.perSecond * dt : 0
  for (; sparksDue >= 1; sparksDue--) {
    for (const side of [1, -1]) sparks.spray(view.rearWheel(side, wheelPosition), car.kart.level(), carried.copy(car.body.linvel()))
  }
  if (!paused) sparks.update(dt)
  // Spår så snart däcken släpper, även utan rök.
  const marking =
    smoking ||
    (!paused && !loop?.active() && !car.airborne() && (Math.abs(car.slipSpeed()) > SKID.fromSlip || (input.brake > SMOKE.brakeMarks && speed > SMOKE.launchSpeed)))
  ;[1, -1].forEach((side, wheel) => {
    // Höjden tas från hjulets kontakt med marken; bilen sjunker ihop i fart och spåret
    // hamnade annars under asfalten.
    const ground = car.vehicle.wheelContactPoint(2 + wheel)
    if (!marking || !ground) return skidMarks.lift(wheel)
    view.rearWheel(side, wheelPosition).y = ground.y + SKID.lift
    skidMarks.draw(wheel, wheelPosition)
  })
  renderer.render(scene, chase.camera)
  if (screen.disturbed()) analog(time / 1000)
})
