import type { CarInput } from './car.ts'
import { type PadState, readPad } from './gamepad.ts'

const BINDINGS = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
}

interface Actions {
  reset(): void
  toggleSound(): void
  nextEngine(): void
  toggleMenu(): void
  isMenuOpen(): boolean
  menuMove(step: 1 | -1): void
  menuSelect(): void
}

/** Returnerar en funktion som anropas en gång per bildruta. Tangentbord och handkontroll fungerar samtidigt. */
export function createInput(actions: Actions): () => CarInput {
  const pressed = new Set<string>()
  addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if (e.code === 'KeyR' && !e.repeat) actions.reset()
    if (e.code === 'KeyM' && !e.repeat) actions.toggleSound()
    if (e.code === 'KeyN' && !e.repeat) actions.nextEngine()
    if (e.code === 'Escape' && !e.repeat) actions.toggleMenu()
    pressed.add(e.code)
  })
  addEventListener('keyup', (e) => pressed.delete(e.code))
  addEventListener('blur', () => pressed.clear())

  let previous: PadState | null = null
  function pollPad(): PadState | null {
    const pad = navigator.getGamepads().find((p) => p !== null)
    const state = pad ? readPad(pad) : null
    if (state) {
      // Bara nya tryck räknas, så att en hållen knapp inte upprepas.
      const tapped = (name: 'restart' | 'menu' | 'select' | 'back' | 'previous' | 'next'): boolean =>
        state[name] && !previous?.[name]
      if (tapped('menu')) actions.toggleMenu()
      else if (actions.isMenuOpen()) {
        if (tapped('back')) actions.toggleMenu()
        if (tapped('previous')) actions.menuMove(-1)
        if (tapped('next')) actions.menuMove(1)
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
