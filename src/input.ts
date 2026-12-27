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
    if (e.code === 'KeyM' && !e.repeat) actions.toggleSound()
    if (e.code === 'Escape' && !e.repeat) actions.toggleMenu()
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
      if (tapped('menu')) actions.toggleMenu()
      else if (actions.isMenuOpen()) {
        if (tapped('back')) actions.toggleMenu()
        for (const direction of ['up', 'down', 'left', 'right'] as const) if (tapped(direction)) actions.menuMove(direction)
        if (tapped('select')) actions.menuSelect()
      } else if (tapped('restart')) actions.reset()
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
