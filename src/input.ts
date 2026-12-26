import type { CarInput } from './car.ts'

const BINDINGS: Record<keyof CarInput, string[]> = {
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
}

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

  return (): CarInput => {
    const down = (action: keyof CarInput) => BINDINGS[action].some((code) => pressed.has(code))
    return {
      throttle: down('throttle'),
      brake: down('brake'),
      left: down('left'),
      right: down('right'),
      handbrake: down('handbrake'),
    }
  }
}
