// Mobilstyrning: luta telefonen för att svänga, gasen går av sig själv, vänster halva av
// skärmen bromsar och höger halva ger handbroms.
import type { CarInput } from './car.ts'
import { sideUp, TILT_LEVELS, tiltSteer } from './tilt.ts'
import { viewSize } from './viewport.ts'

/** Pekskärm som huvudsaklig pekare. ?touch i adressen tvingar fram mobilläget vid provning. */
export const isTouchDevice = (): boolean =>
  new URLSearchParams(location.search).has('touch') || matchMedia('(pointer: coarse)').matches

export interface TouchActions {
  toggleMenu(): void
  restart(): void
  /** Spelets yta har bytt storlek. */
  resized(): void
}

export interface Touch {
  /** Lägger mobilens styrning ovanpå övrig inmatning. */
  drive(input: CarInput, racing: boolean): CarInput
}

const TILT_KEY = 'theCarGame.tilt'

type Permission = { requestPermission?: () => Promise<'granted' | 'denied'> }

export function createTouch(actions: TouchActions): Touch {
  const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!
  document.body.classList.add('touch')
  element('menu-tyres').hidden = true // däckvärmningen kräver gas och ratt för hand

  let level = TILT_LEVELS.find((l) => l.id === localStorage.getItem(TILT_KEY)) ?? TILT_LEVELS[1]
  const tiltButton = element('menu-tilt')
  const showLevel = (): void => {
    tiltButton.textContent = `Lutning: ${level.label}`
  }
  tiltButton.hidden = false
  tiltButton.addEventListener('click', () => {
    level = TILT_LEVELS[(TILT_LEVELS.indexOf(level) + 1) % TILT_LEVELS.length]
    localStorage.setItem(TILT_KEY, level.id)
    showLevel()
  })
  showLevel()

  // Vrider inte telefonen skärmen själv, t.ex. med rotationslås, vrids spelet i stället.
  let side: 90 | 270 = 90
  const orient = (): void => {
    const turned = innerHeight > innerWidth
    const { classList, style } = document.body
    classList.toggle('turned', turned)
    classList.toggle('turned-left', turned && side === 270)
    const [width, height] = viewSize()
    style.setProperty('--w', `${width}px`)
    style.setProperty('--h', `${height}px`)
    classList.toggle('short', height <= 500)
    actions.resized()
  }
  addEventListener('resize', orient)
  orient()

  let tilt: { beta: number; gamma: number } | null = null
  addEventListener('deviceorientation', (e) => {
    if (e.beta === null || e.gamma === null) return
    tilt = { beta: e.beta, gamma: e.gamma }
    element('tilt-hint').hidden = true
    const up = sideUp(e.beta, e.gamma)
    if (up && up !== side && document.body.classList.contains('turned')) {
      side = up
      orient()
    }
  })

  const held = { brake: false, slide: false }
  for (const [id, key] of [['touch-brake', 'brake'], ['touch-slide', 'slide']] as const) {
    const zone = element(id)
    zone.addEventListener('pointerdown', (e) => {
      zone.setPointerCapture(e.pointerId)
      held[key] = true
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      zone.addEventListener(type, () => (held[key] = false))
    }
    zone.addEventListener('contextmenu', (e) => e.preventDefault()) // långt tryck öppnar annars en meny
  }
  element('touch-menu').addEventListener('click', actions.toggleMenu)
  element('touch-restart').addEventListener('click', actions.restart)

  // Skärmen får inte slockna medan man styr utan att röra den.
  const stayAwake = (): void => {
    navigator.wakeLock?.request('screen').catch((error) => console.info('Kunde inte hålla skärmen tänd', error))
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) stayAwake()
  })

  /** Allt här kräver att det sker direkt i ett tryck från användaren. */
  const prepare = (): void => {
    const orientation = window.DeviceOrientationEvent as unknown as Permission | undefined
    orientation
      ?.requestPermission?.()
      .then((answer) => {
        element('tilt-hint').hidden = answer === 'granted'
      })
      .catch((error) => console.warn('Kunde inte fråga om rörelsesensorn', error))
    stayAwake()
    // Helskärm och låst liggande läge finns inte överallt, bland annat inte på iPhone.
    const lock = window.screen.orientation as unknown as { lock?: (to: string) => Promise<void> }
    document.documentElement
      .requestFullscreen?.()
      .then(() => lock.lock?.('landscape'))
      .catch((error) => console.info('Helskärm eller liggande lås gick inte', error))
  }
  element('splash').addEventListener('click', prepare)
  element('menu-start').addEventListener('click', prepare)

  return {
    drive(input, racing) {
      const pad = navigator.getGamepads().some((p) => p !== null)
      const brake = held.brake ? 1 : input.brake
      const angle = document.body.classList.contains('turned') ? side : (window.screen.orientation?.angle ?? 0)
      return {
        throttle: !pad && racing && !brake ? 1 : input.throttle,
        brake,
        steer: input.steer || (tilt ? tiltSteer(tilt.beta, tilt.gamma, angle, level.full) : 0),
        handbrake: input.handbrake || held.slide,
      }
    },
  }
}
