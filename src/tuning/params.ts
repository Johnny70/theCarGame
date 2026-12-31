// Inställningarna som går att labba med, och hur de läses, ändras och sparas.
// Värdena skrivs direkt i config-objekten, som spelet läser varje bildruta.
import type { DriftStyle } from '../car.ts'
import { ARCADE, AUTO_DRIFT, CAR, DRIFT, DRIFT_ASSIST, DRIFT_BOOST, ENGINE, GAMEPAD, KART, SPEED_FEEL, TAP_DRIFT } from '../config.ts'

export interface Param {
  id: string
  group: string
  label: string
  target: Record<string, number>
  key: string
  min: number
  max: number
  step: number
}

/** Ändringar mot spelets standard, per id. */
export type Values = Record<string, number>

function define<T extends object>(
  group: string,
  name: string,
  object: T,
  rows: [keyof T & string, string, number, number, number][],
): Param[] {
  const target = object as unknown as Record<string, number>
  return rows.map(([key, label, min, max, step]) => ({ id: `${name}.${key}`, group, label, target, key, min, max, step }))
}

export const PARAMS: readonly Param[] = [
  ...define('Arkad', 'ARCADE', ARCADE, [
    ['turn', 'Svänger (rad/s)', 0.8, 4, 0.05],
    ['grip', 'Grepp (lägre = mer sladd)', 1.5, 30, 0.5],
    ['slideGrip', 'Grepp med handbroms', 1, 10, 0.5],
    ['response', 'Rattens snärt', 2, 40, 0.5],
    ['highSpeedCalm', 'Lugnare i toppfart (andel)', 0, 0.7, 0.05],
    ['brake', 'Broms (m/s²)', 10, 60, 1],
  ]),
  ...define('Enkel sladd', 'AUTO_DRIFT', AUTO_DRIFT, [
    ['angle', 'Största vinkel (rad)', 0, 0.6, 0.01],
    ['base', 'Storlek i början (andel)', 0, 1, 0.05],
    ['grow', 'Växer av sig själv (andel/s)', 0, 1.5, 0.05],
    ['control', 'Spakens kraft (andel/s)', 0.2, 3, 0.1],
    ['drag', 'Fartförlust vid stor sladd (m/s²)', 0, 25, 1],
    ['bend', 'Kurva som startar (rad/s)', 0.1, 1.5, 0.05],
    ['steerIn', 'Ratt som startar (0–1)', 0.2, 0.95, 0.05],
    ['minSpeed', 'Lägsta fart (m/s)', 5, 40, 1],
  ]),
  ...define('Sladdhjälp', 'DRIFT_ASSIST', DRIFT_ASSIST, [
    ['strength', 'Följ vägen (0–1)', 0, 1, 0.05],
    ['line', 'Spakens spelrum i sidled (m)', 0, 9, 0.5],
    ['seconds', 'Titta framåt (s)', 0.2, 1, 0.05],
  ]),
  ...define('Bromsnudd: beteende', 'TAP_DRIFT', TAP_DRIFT, [
    ['angle', 'Sladdvinkel (rad)', 0, 0.8, 0.01],
    ['turnRate', 'Hur snävt (rad/s)', 0.3, 4, 0.05],
    ['steerControl', 'Ratten styr snävheten (0–1)', 0, 1, 0.05],
    ['attack', 'Hur hastigt den lägger sig', 1, 30, 0.5],
    ['kick', 'Knyck i starten (rad/s)', 0, 5, 0.1],
    ['release', 'Upprätning efteråt (s)', 0, 1.5, 0.05],
    ['sideStiffness', 'Däckens sidgrepp', 0, 1, 0.01],
    ['speedChange', 'Fart i sladden (m/s²)', -30, 20, 1],
    ['exitBoost', 'Skjuts efteråt (m/s²)', 0, 40, 1],
    ['exitSeconds', 'Skjutsens längd (s)', 0.1, 2, 0.05],
  ]),
  ...define('Bromsnudd: start och slut', 'TAP_DRIFT', TAP_DRIFT, [
    ['minSpeed', 'Lägsta fart (m/s)', 0, 60, 1],
    ['minSteer', 'Ratt som krävs', 0, 0.9, 0.05],
    ['tapSeconds', 'Längsta nudd (s)', 0.1, 1.5, 0.05],
    ['waitSeconds', 'Vänta på gas (s)', 0, 2, 0.05],
    ['needSteer', 'Släppt ratt avslutar (0/1)', 0, 1, 1],
    ['needGas', 'Släppt gas avslutar (0/1)', 0, 1, 1],
    ['maxSeconds', 'Längsta sladd (s, 0 = fri)', 0, 5, 0.1],
  ]),
  ...define('Bromsnudd: syns och hörs', 'TAP_DRIFT', TAP_DRIFT, [
    ['visualAngle', 'Bilen ritas snedare (rad)', 0, 0.8, 0.01],
    ['lean', 'Krängning (rad)', -0.3, 0.3, 0.01],
    ['cameraSwing', 'Kameran svänger ut (rad)', -0.8, 0.8, 0.01],
    ['shake', 'Skakning', 0, 0.4, 0.005],
    ['screech', 'Däckskrik (gånger)', 0, 5, 0.1],
  ]),
  ...define('Kartsladd', 'KART', KART, [
    ['angle', 'Sladdvinkel (rad)', 0, 0.8, 0.01],
    ['turnMid', 'Svänger, ratten rakt (rad/s)', 0.3, 3, 0.05],
    ['turnRange', 'Rattens spelrum (rad/s)', 0, 2, 0.05],
    ['acceleration', 'Turbons styrka (m/s²)', 0, 40, 1],
    ['tightBonus', 'Snäv sladd laddar fortare', 0, 2, 0.1],
    ['minSpeed', 'Lägsta fart (m/s)', 0, 40, 1],
    ['hopHeight', 'Hoppets höjd (m)', 0, 1, 0.05],
  ]),
  ...define('Drift', 'DRIFT', DRIFT, [
    ['angle', 'Sladdvinkel (rad)', 0, 0.9, 0.01],
    ['turnRate', 'Svänger i drift (rad/s)', 0.3, 4, 0.05],
    ['response', 'Hur snabbt nosen vrids in', 1, 25, 0.5],
    ['sideStiffness', 'Däckens sidgrepp i drift', 0, 1, 0.01],
    ['maxAngle', 'Största vinkel (rad)', 0.1, 1.2, 0.01],
    ['correction', 'Spärrens styrka', 0, 20, 0.5],
    ['minSpeed', 'Lägsta fart (m/s)', 0, 30, 1],
  ]),
  ...define('Driftskjuts', 'DRIFT_BOOST', DRIFT_BOOST, [
    ['acceleration', 'Styrka (m/s²)', 0, 40, 1],
    ['seconds', 'Längd vid full (s)', 0.2, 4, 0.1],
    ['minSeconds', 'Kortaste sladd (s)', 0, 2, 0.05],
    ['fullSeconds', 'Sladd för full (s)', 0.3, 4, 0.1],
    ['angle', 'Vinkel för att ladda (rad)', 0, 0.6, 0.01],
  ]),
  ...define('Styrning', 'CAR', CAR, [
    ['steerLow', 'Utslag i låg fart (rad)', 0.1, 1, 0.01],
    ['steerHigh', 'Utslag i toppfart (rad)', 0.02, 0.4, 0.005],
    ['steerSpeed', 'Insvängning', 0.5, 10, 0.1],
    ['steerReturn', 'Upprätning', 0.5, 15, 0.1],
  ]),
  ...define('Grepp och fart', 'CAR', CAR, [
    ['grip', 'Väggrepp', 0.5, 8, 0.1],
    ['sideStiffness', 'Sidgrepp', 0.1, 2, 0.05],
    ['downforce', 'Nedåtkraft', 0, 1, 0.01],
    ['engineForce', 'Motorkraft', 500, 5000, 50],
    ['topSpeed', 'Toppfart (m/s)', 30, 130, 1],
    ['brakeImpulse', 'Broms', 5, 80, 1],
    ['rollingBrake', 'Motorbroms', 0, 5, 0.1],
  ]),
  ...define('Handkontroll', 'GAMEPAD', GAMEPAD, [
    ['stickCurve', 'Spakens kurva', 0.5, 3, 0.05],
    ['stickDeadzone', 'Glapp i mitten', 0, 0.4, 0.01],
  ]),
  ...define('Fartkänsla', 'SPEED_FEEL', SPEED_FEEL, [
    ['extraFov', 'Vidare synfält (grader)', 0, 45, 1],
    ['shake', 'Skakning', 0, 0.3, 0.005],
    ['from', 'Skakning börjar vid (andel)', 0, 0.95, 0.05],
  ]),
]

const tap = (values: Record<string, number>): Values =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [`TAP_DRIFT.${key}`, value]))

/** Färdiga lägen för bromsnudden att utgå från. */
export const TAP_PRESETS: Record<string, Values> = {
  Mild: {},
  // Efter hur sladden i Trackmania beskrivs: bara i hög fart, syns tydligt, kostar lite fart.
  Trackmania: tap({ minSpeed: 35, angle: 0.35, turnRate: 2.3, attack: 5, release: 0.4, speedChange: -3, visualAngle: 0.12, cameraSwing: 0.1, screech: 2.5 }),
  Tydlig: tap({ angle: 0.3, turnRate: 2.3, kick: 1.2, visualAngle: 0.12, lean: 0.05, cameraSwing: 0.2, screech: 1.8, exitBoost: 10 }),
  Vild: tap({ angle: 0.45, turnRate: 2.7, kick: 2.5, attack: 16, release: 0.35, visualAngle: 0.3, lean: 0.1, cameraSwing: 0.35, shake: 0.08, screech: 3, exitBoost: 18 }),
}

/** Byter läge för bromsnudden och behåller övriga ändringar. */
export function withPreset(current: Values, name: string): Values {
  const others = Object.entries(current).filter(([id]) => !id.startsWith('TAP_DRIFT.'))
  return { ...Object.fromEntries(others), ...TAP_PRESETS[name] }
}

const DEFAULTS: Values = Object.fromEntries(PARAMS.map((p) => [p.id, p.target[p.key]]))
const BASE_TOP_SPEED = ENGINE.topSpeed
const BASE_GEARS = [...ENGINE.gearTops]

export const defaultOf = (param: Param): number => DEFAULTS[param.id]

/** Växellådan räknas om när toppfarten ändras, så att motorljudet följer med. */
export function syncGears(): void {
  const scale = CAR.topSpeed / BASE_TOP_SPEED
  ENGINE.topSpeed = CAR.topSpeed
  ENGINE.gearTops = BASE_GEARS.map((top, i) => (i === BASE_GEARS.length - 1 ? CAR.topSpeed : top * scale))
}

/** Standardvärdena med ändringarna ovanpå. */
export function apply(changes: Values): void {
  for (const p of PARAMS) p.target[p.key] = changes[p.id] ?? DEFAULTS[p.id]
  syncGears()
}

export function changes(): Values {
  return Object.fromEntries(PARAMS.filter((p) => p.target[p.key] !== DEFAULTS[p.id]).map((p) => [p.id, p.target[p.key]]))
}

/** Sparade värden kan vara gamla eller trasiga: okända namn och orimliga tal hoppas över. */
export function clean(data: unknown): Values {
  if (typeof data !== 'object' || data === null) return {}
  const source = data as Record<string, unknown>
  const result: Values = {}
  for (const { id, min, max } of PARAMS) {
    const value = source[id]
    if (typeof value === 'number' && value >= min && value <= max) result[id] = value
  }
  return result
}

/** Text att klistra in när värdena ska bli spelets standard. */
export function describe(values: Values): string {
  const lines = Object.entries(values).map(([id, value]) => `${id} = ${value} (var ${DEFAULTS[id]})`)
  return lines.length ? lines.join('\n') : 'Inga ändringar mot standard'
}

// Grupper som bara används av vissa körsätt (se car.ts). Övriga påverkar alla.
const ONLY_FOR: Record<string, readonly DriftStyle[]> = {
  ARCADE: ['arcade'],
  AUTO_DRIFT: ['auto'],
  TAP_DRIFT: ['auto', 'classic'],
  KART: ['kart'],
  DRIFT_BOOST: ['classic'],
}

/** Sant om något av de ändrade värdena gör skillnad för körsättet. */
export const affects = (values: Values, style: DriftStyle): boolean =>
  Object.keys(values).some((id) => ONLY_FOR[id.split('.')[0]]?.includes(style) ?? true)
