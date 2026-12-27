// Bilarna att välja mellan. Fysiken är densamma för alla, så tider kan jämföras.
// Ny bil: en byggfunktion och var dekalerna ska sitta.
import type * as THREE from 'three'
import type { EngineId } from '../config.ts'
import type { Decal } from '../sponsor.ts'
import { createFerrari312T2, createLotus78, createMcLarenM23 } from './seventies.ts'
import { createSixWheeler } from './sixWheeler.ts'
import { createSupersport } from './supersport.ts'

export interface CarModel {
  id: string
  name: string
  engine: EngineId
  build(paint?: number): THREE.Group
  decals: Decal[]
}

const SPONSOR = 'TURBOÄLGEN'
// 76–77 års bilar bär påhittade namn som blinkar till de riktiga sponsorerna.
const TYRES = 'GODÅR'
const SECOND_SPONSOR = 'SLADD & CO'
const SAYING = 'EN STOR KUK ÄR EN KLEN TRÖST I ETT FATTIGT HEM'
const NUMBER = '3'
const UP = -Math.PI / 2

const BLACK = '#10141c'
const WHITE = '#f4f4f0'

/** Nummer och reklam på vänster och höger sidoponton. */
function onPods(x: number, y: number, number: Omit<Decal, 'target' | 'position' | 'rotation'>, sponsor: Omit<Decal, 'target' | 'position' | 'rotation'>, z: [number, number]): Decal[] {
  return [1, -1].flatMap((side): Decal[] => {
    const target = side > 0 ? 'podLeft' : 'podRight'
    const rotation: [number, number, number] = [0, (side * Math.PI) / 2, 0]
    return [
      { ...number, target, rotation, position: [side * x, y, z[0]] },
      { ...sponsor, target, rotation, position: [side * x, y, z[1]] },
    ]
  })
}

export const CARS: CarModel[] = [
  {
    id: 'sexhjuling',
    name: 'Tyrrell P34',
    engine: 'dfv',
    build: createSixWheeler,
    decals: [
      { target: 'wing', position: [0, 0.43, -0.66], rotation: [UP, 0, Math.PI], size: [0.46, 0.115], text: 'ÄLG', fixed: true },
      ...[1, -1].map((side): Decal => ({ target: side > 0 ? 'endLeft' : 'endRight', position: [side * 0.347, 0.095, 0.655], rotation: [0, (side * Math.PI) / 2, 0], size: [0.17, 0.045], text: TYRES, fixed: true })),
      { target: 'nose', position: [0, 0.12, 0.645], rotation: [UP, 0, 0], size: [0.42, 0.024], depth: 0.16, text: SAYING, fixed: true },
      { target: 'tub', position: [0, 0.18, 0.37], rotation: [UP, 0, 0], size: [0.12, 0.12], text: NUMBER, number: true },
      ...[1, -1].flatMap((side): Decal[] => {
        const target = side > 0 ? 'podLeft' : 'podRight'
        const turn: [number, number, number] = [0, (side * Math.PI) / 2, 0]
        return [
          { target, position: [side * 0.25, 0.098, 0.04], rotation: turn, size: [0.09, 0.09], text: NUMBER, number: true },
          { target, position: [side * 0.25, 0.095, -0.16], rotation: turn, size: [0.22, 0.055], text: 'FÖRSTA SPARBANKEN', fixed: true },
        ]
      }),
    ],
  },
  {
    id: 'ferrari312t2',
    name: 'Ferrari 312T2',
    engine: 'flat12',
    build: createFerrari312T2,
    decals: [
      { target: 'wing', position: [0, 0.38, -0.66], rotation: [UP, 0, Math.PI], size: [0.42, 0.105], text: 'AJJP', fixed: true },
      ...[1, -1].map((side): Decal => ({ target: 'frontWing', position: [side * 0.17, 0.054, 0.715], rotation: [UP, 0, 0], size: [0.18, 0.05], text: TYRES, fixed: true })),
      { target: 'nose', position: [0, 0.14, 0.54], rotation: [UP, 0, 0], size: [0.1, 0.1], depth: 0.16, text: '1', number: true, ink: BLACK, paper: WHITE },
      ...onPods(0.245, 0.09, { size: [0.085, 0.085], text: '1', number: true, ink: BLACK, paper: WHITE }, { size: [0.2, 0.05], text: 'HÖJER UR', fixed: true }, [-0.19, -0.02]),
    ],
  },
  {
    id: 'mclarenm23',
    name: 'McLaren M23',
    engine: 'dfv',
    build: createMcLarenM23,
    decals: [
      { target: 'wing', position: [0, 0.38, -0.66], rotation: [UP, 0, Math.PI], size: [0.42, 0.105], text: 'MALMBORO', fixed: true },
      { target: 'nose', position: [0, 0.07, 0.705], rotation: [UP, 0, 0], size: [0.2, 0.045], depth: 0.16, text: TYRES, fixed: true },
      { target: 'nose', position: [0, 0.09, 0.63], rotation: [UP, 0, 0], size: [0.11, 0.11], depth: 0.16, text: '11', number: true, ink: '#ff4a12' },
      ...[1, -1].map((side): Decal => ({ target: 'airbox', position: [side * 0.045, 0.27, -0.19], rotation: [0, (side * Math.PI) / 2, 0], size: [0.18, 0.045], text: 'MALMBORO', ink: BLACK, paper: WHITE, fixed: true })),
      ...onPods(0.253, 0.08, { size: [0.085, 0.085], text: '11', number: true, ink: '#ff4a12' }, { size: [0.2, 0.05], text: 'TAXAKO', fixed: true }, [-0.17, 0.0]),
    ],
  },
  {
    id: 'lotus78',
    name: 'Lotus 78',
    engine: 'dfv',
    build: createLotus78,
    decals: [
      { target: 'wing', position: [0, 0.38, -0.66], rotation: [UP, 0, Math.PI], size: [0.42, 0.105], text: 'JAN PLÅTARE SPECIAL', ink: '#d9b23a', paper: '#0a0a0c', fixed: true },
      ...[1, -1].map((side): Decal => ({ target: side > 0 ? 'frontLeft' : 'frontRight', position: [side * 0.14, 0.058, 0.675], rotation: [UP, 0, 0], size: [0.14, 0.038], text: TYRES, ink: '#d9b23a', paper: '#0a0a0c', fixed: true })),
      { target: 'nose', position: [0, 0.11, 0.58], rotation: [UP, 0, 0], size: [0.075, 0.075], depth: 0.16, text: '5', number: true, ink: '#d9b23a' },
      ...onPods(0.273, 0.067, { size: [0.075, 0.075], text: '5', number: true, ink: '#d9b23a' }, { size: [0.3, 0.05], text: 'VALVLÖS', ink: '#d9b23a', paper: '#0a0a0c', fixed: true }, [-0.24, -0.02]),
    ],
  },
  {
    id: 'supersport',
    name: 'Supersport',
    engine: 'v10',
    build: createSupersport,
    decals: [
      { target: 'wing', position: [0, 0.354, -0.636], rotation: [UP, 0, Math.PI], size: [0.46, 0.115], text: SPONSOR },
      { target: 'shell', position: [0.32, 0.17, -0.07], rotation: [0, Math.PI / 2, 0], size: [0.26, 0.065], text: SECOND_SPONSOR },
      { target: 'shell', position: [-0.32, 0.17, -0.07], rotation: [0, -Math.PI / 2, 0], size: [0.26, 0.065], text: SECOND_SPONSOR },
    ],
  },
]

/** Bilen med angivet id, annars den förvalda. */
export function findCar(id: string | null): CarModel {
  return CARS.find((car) => car.id === id) ?? CARS[0]
}
