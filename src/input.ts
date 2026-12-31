import type { CarInput } from './car.ts'
import { type PadState, readPad } from './gamepad.ts'
import type { Direction } from './menuNav.ts'

const BINDINGS = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
}

const ARROWS: Partial<Record<string, Direction>> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

interface Actions {
  /** Sant medan startskärmen visas. */
  splashVisible(): boolean
  closeSplash(): void
  reset(): void
  toggleSound(): void
  toggleMenu(): void
  isMenuOpen(): boolean
  menuMove(direction: Direction): void
  menuSelect(): void
  isReplaying(): boolean
  watchReplay(): void
  closeReplay(): void
  replayCamera(by: number): void
  toggleLab(): void
  compareLab(): void
}

/** Returnerar en funktion som anropas en gång per bildruta. Tangentbord och handkontroll fungerar samtidigt. */
export function createInput(actions: Actions): () => CarInput {
  const pressed = new Set<string>()
  addEventListener('keydown', (e) => {
    // Skriver man i ett textfält ska tangenterna inte styra spelet.
    if (e.target instanceof HTMLInputElement) return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.code === 'KeyR' && !e.repeat) actions.reset()
    if (actions.isReplaying() && !e.repeat) {
      if (e.code === 'Escape') return actions.closeReplay()
      if (e.code === 'ArrowLeft') actions.replayCamera(-1)
      if (e.code === 'ArrowRight' || e.code === 'KeyC') actions.replayCamera(1)
    }
    if (e.code === 'KeyV' && !e.repeat && !actions.isMenuOpen()) actions.watchReplay()
    if (e.code === 'KeyM' && !e.repeat) actions.toggleSound()
    if (e.code === 'Escape' && !e.repeat) actions.toggleMenu()
    const arrow = ARROWS[e.code]
    if (arrow && !e.repeat && actions.isMenuOpen() && !actions.splashVisible()) actions.menuMove(arrow)
    if (e.code === 'KeyT' && !e.repeat) actions.toggleLab()
    if (e.code === 'KeyB' && !e.repeat) actions.compareLab()
    pressed.add(e.code)
  })
  addEventListener('keyup', (e) => pressed.delete(e.code))
  addEventListener('blur', () => pressed.clear())

  let previous: PadState | null = null
  function pollPad(): PadState | null {
    const pad = navigator.getGamepads().find((p) => p !== null)
    const state = pad ? readPad(pad, previous) : null
    if (state) {
      // Bara nya tryck räknas, så att en hållen knapp inte upprepas.
      const tapped = (name: 'restart' | 'menu' | 'select' | 'back' | 'up' | 'down' | 'left' | 'right' | 'lab' | 'compare'): boolean =>
        state[name] && !previous?.[name]
      if (actions.splashVisible()) {
        const any = (['select', 'back', 'menu', 'restart', 'lab', 'compare', 'up', 'down', 'left', 'right'] as const).some(tapped)
        // Trycket går åt till att stänga startskärmen.
        if (any || state.throttle > 0.5 || state.brake > 0.5) actions.closeSplash()
        previous = state
        return state
      }
      if (tapped('lab')) actions.toggleLab()
      if (tapped('compare')) actions.compareLab()
      if (actions.isReplaying()) {
        if (tapped('back') || tapped('menu')) actions.closeReplay()
        if (tapped('left')) actions.replayCamera(-1)
        if (tapped('right')) actions.replayCamera(1)
        if (tapped('restart')) actions.reset()
      } else if (tapped('menu')) actions.toggleMenu()
      else if (actions.isMenuOpen()) {
        if (tapped('back')) actions.toggleMenu()
        for (const direction of ['up', 'down', 'left', 'right'] as const) if (tapped(direction)) actions.menuMove(direction)
        if (tapped('select')) actions.menuSelect()
      } else {
        if (tapped('restart')) actions.reset()
        if (tapped('back')) actions.watchReplay()
      }
    }
    previous = state
    return state
  }

  return (): CarInput => {
    const pad = pollPad()
    const down = (action: keyof typeof BINDINGS): boolean => BINDINGS[action].some((code) => pressed.has(code))
    const keySteer = Number(down('left')) - Number(down('right'))
    return {
      throttle: Math.max(Number(down('throttle')), pad?.throttle ?? 0),
      brake: Math.max(Number(down('brake')), pad?.brake ?? 0),
      steer: keySteer || (pad?.steer ?? 0),
      handbrake: down('handbrake') || (pad?.handbrake ?? false),
    }
  }
}
