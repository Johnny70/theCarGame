// Tolkar en handkontroll enligt webbläsarens standardlayout (Xbox, PlayStation m.fl.).
import { GAMEPAD } from './config.ts'

type Flick = 'up' | 'down' | 'left' | 'right'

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
  flicked: Flick | null // dit spaken förts, för menyn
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
  // I menyn låser spaken sin riktning tills den nästan släppts, så att en sned spak som
  // darrar inte hoppar mellan två riktningar. Ett nytt steg tas längs den axel den förs mest.
  const along: Record<Flick, number> = { up: -y, down: y, left: -x, right: x }
  const held = before?.flicked
  const flicked =
    held && along[held] > GAMEPAD.menuRelease
      ? held
      : ((Object.keys(along) as Flick[]).find(
          (to) => along[to] > GAMEPAD.menuStick && along[to] >= Math.max(Math.abs(x), Math.abs(y)),
        ) ?? null)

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
    flicked,
    back: button(BUTTON.b),
    up: button(BUTTON.up) || flicked === 'up',
    down: button(BUTTON.down) || flicked === 'down',
    left: button(BUTTON.left) || flicked === 'left',
    right: button(BUTTON.right) || flicked === 'right',
  }
}
