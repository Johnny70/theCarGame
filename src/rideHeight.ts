// Fjädringen trycks ihop mycket i hög fart. Karossen lyfts då så att hjulen inte går igenom den,
// medan de står kvar mot vägen.
import { Quaternion, Vector3 } from 'three'
import { type Car, WHEEL_RADIUS } from './car.ts'
import { CAR_SCALE, KART, RACE, RIDE } from './config.ts'

/** `rises` är hur långt varje hjul gått upp från viloläget, i modellens mått. */
export function bodyLift(rises: readonly number[]): number {
  return Math.max(0, ...rises.map((rise) => rise - RIDE.maxWheelRise))
}

const left = new Vector3()
const forward = new Vector3()
const up = new Vector3()
const correction = new Quaternion()

/**
 * Vrider tillbaka det mesta av krängningen, så att bilen ritas nästan vågrät på sina hjul.
 * Kurs och lutning framåt ändras inte, och en bil på väg att slå runt lämnas som den är.
 */
export function levelled(rotation: Quaternion): Quaternion {
  if (up.set(0, 1, 0).applyQuaternion(rotation).y < 0.5) return rotation
  left.set(1, 0, 0).applyQuaternion(rotation)
  forward.set(0, 0, 1).applyQuaternion(rotation)
  const roll = Math.asin(Math.min(Math.max(left.y, -1), 1))
  return rotation.premultiply(correction.setFromAxisAngle(forward, -roll * (1 - RIDE.lean)))
}

/**
 * Hjulaxlarnas höjd i modellens mått, i den ritade bilens koordinater. Med markkontakt utgår
 * den från vägen under hjulet, annars från fjädringen.
 */
export function wheelHeights(car: Pick<Car, 'vehicle'>, wheels: readonly number[], position: Vector3, drawn: Quaternion): number[] {
  const { vehicle } = car
  const toCar = drawn.clone().invert()
  const contacts = wheels.map((wheel) => (vehicle.wheelIsInContact(wheel) ? vehicle.wheelContactPoint(wheel) : null))
  // Ett hjul som lyft i kurvan ställs i höjd med vägen under de andra.
  const ground = Math.min(...contacts.flatMap((contact) => (contact ? [contact.y] : [])))
  return wheels.map((wheel, i) => {
    const mount = vehicle.wheelChassisConnectionPointCs(wheel)!
    if (ground === Infinity) return (mount.y - vehicle.wheelSuspensionLength(wheel)!) / CAR_SCALE
    const at = new Vector3(mount.x, 0, mount.z).applyQuaternion(drawn).add(position)
    at.y = (contacts[i]?.y ?? ground) + WHEEL_RADIUS
    return at.sub(position).applyQuaternion(toCar).y / CAR_SCALE
  })
}

/** Karossens höjd i meter: fjädringens lyft och hoppet in i en kartsladd läggs ihop. */
export function bodyHeight(lift: number, hop: number): number {
  return lift * CAR_SCALE + hop * KART.hopHeight
}

/**
 * Bilen hänger i luften och sänks under nedräkningen, så att den står på marken en stund före
 * "kör". `left` och `total` är nedräkningens sekunder, svaret är meter över marken.
 */
export function descentHeight(left: number, total: number): number {
  const part = Math.min(Math.max((total - left) / (total - RACE.dropDoneBefore), 0), 1)
  return RACE.dropHeight * (1 - part * part) // tar fart mot slutet, så att den slår i backen
}
