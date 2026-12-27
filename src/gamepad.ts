// Tolkar en handkontroll enligt webbläsarens standardlayout (Xbox, PlayStation m.fl.).
import { GAMEPAD } from './config.ts'

const BUTTON = { a: 0, b: 1, x: 2, y: 3, lt: 6, rt: 7, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 }

export interface PadSnapshot {
  axes: readonly number[]
  buttons: readonly { pressed: boolean; value: number }[]
}

export interface PadState {
  throttle: number // 0–1
  brake: number // 0–1
  steer: number // -1 till 1, positivt åt vänster
  handbrake: boolean
  /** Knappar som ska verka en gång per tryck. */
  restart: boolean
  menu: boolean
  select: boolean
  back: boolean
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  lab: boolean // visar labbpanelen i utvecklingsläget
  compare: boolean // växlar uppsättning A/B
}

/** Tar bort glappet runt viloläget och sträcker ut resten till hela 0–1. */
function beyond(value: number, deadzone: number): number {
  return Math.max(0, (Math.abs(value) - deadzone) / (1 - deadzone)) * Math.sign(value)
}

/** `before` är förra avläsningen, så att spaken inte fladdrar fram och tillbaka vid tröskeln. */
export function readPad(pad: PadSnapshot, before?: PadState | null): PadState {
  const button = (index: number): boolean => pad.buttons[index]?.pressed ?? false
  const trigger = (index: number): number => Math.min(beyond(pad.buttons[index]?.value ?? 0, GAMEPAD.triggerDeadzone), 1)
  const [x = 0, y = 0] = pad.axes
  // Kurvan ger finare styrning nära mitten utan att ta bort fullt utslag.
  const stick = Math.min(Math.abs(beyond(x, GAMEPAD.stickDeadzone)), 1) ** GAMEPAD.stickCurve * Math.sign(x)
  const dpad = Number(button(BUTTON.left)) - Number(button(BUTTON.right))
  // I menyn räknas bara den axel spaken förs mest åt, och den ska nästan släppas innan nästa steg.
  const flick = (value: number, other: number, held: boolean): boolean =>
    value > (held ? GAMEPAD.menuRelease : GAMEPAD.menuStick) && value >= Math.abs(other)

  return {
    throttle: trigger(BUTTON.rt),
    brake: trigger(BUTTON.lt),
    steer: dpad || -stick || 0,
    handbrake: button(BUTTON.a),
    restart: button(BUTTON.y),
    menu: button(BUTTON.menu),
    select: button(BUTTON.a),
    lab: button(BUTTON.view),
    compare: button(BUTTON.x),
    back: button(BUTTON.b),
    up: button(BUTTON.up) || flick(-y, x, before?.up ?? false),
    down: button(BUTTON.down) || flick(y, x, before?.down ?? false),
    left: button(BUTTON.left) || flick(-x, y, before?.left ?? false),
    right: button(BUTTON.right) || flick(x, y, before?.right ?? false),
  }
}
