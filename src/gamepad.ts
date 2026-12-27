// Tolkar en handkontroll enligt webbläsarens standardlayout (Xbox, PlayStation m.fl.).
import { GAMEPAD } from './config.ts'

const BUTTON = { a: 0, b: 1, y: 3, lt: 6, rt: 7, menu: 9, up: 12, down: 13, left: 14, right: 15 }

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
  previous: boolean
  next: boolean
}

/** Tar bort glappet runt viloläget och sträcker ut resten till hela 0–1. */
function beyond(value: number, deadzone: number): number {
  return Math.max(0, (Math.abs(value) - deadzone) / (1 - deadzone)) * Math.sign(value)
}

export function readPad(pad: PadSnapshot): PadState {
  const button = (index: number): boolean => pad.buttons[index]?.pressed ?? false
  const trigger = (index: number): number => Math.min(beyond(pad.buttons[index]?.value ?? 0, GAMEPAD.triggerDeadzone), 1)
  const [x = 0, y = 0] = pad.axes
  // Kurvan ger finare styrning nära mitten utan att ta bort fullt utslag.
  const stick = Math.min(Math.abs(beyond(x, GAMEPAD.stickDeadzone)), 1) ** GAMEPAD.stickCurve * Math.sign(x)
  const dpad = Number(button(BUTTON.left)) - Number(button(BUTTON.right))

  return {
    throttle: trigger(BUTTON.rt),
    brake: trigger(BUTTON.lt),
    steer: dpad || -stick || 0,
    handbrake: button(BUTTON.a),
    restart: button(BUTTON.y),
    menu: button(BUTTON.menu),
    select: button(BUTTON.a),
    back: button(BUTTON.b),
    previous: button(BUTTON.up) || button(BUTTON.left) || y < -GAMEPAD.menuStick || x < -GAMEPAD.menuStick,
    next: button(BUTTON.down) || button(BUTTON.right) || y > GAMEPAD.menuStick || x > GAMEPAD.menuStick,
  }
}
