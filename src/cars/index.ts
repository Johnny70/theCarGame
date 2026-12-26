// Bilarna att välja mellan. Fysiken är densamma för alla, så tider kan jämföras.
// Ny bil: en byggfunktion och var dekalerna ska sitta.
import type * as THREE from 'three'
import type { Decal } from '../sponsor.ts'
import { createSixWheeler } from './sixWheeler.ts'
import { createSupersport } from './supersport.ts'

export interface CarModel {
  id: string
  name: string
  build(paint?: number): THREE.Group
  decals: Decal[]
}

const SPONSOR = 'TURBOÄLGEN'
const SECOND_SPONSOR = 'SLADD & CO'
const SAYING = 'EN STOR KUK ÄR\nEN KLEN TRÖST I\nETT FATTIGT HEM'
const NUMBER = '3'
const UP = -Math.PI / 2

export const CARS: CarModel[] = [
  {
    id: 'sexhjuling',
    name: 'Sexhjulingen',
    build: createSixWheeler,
    decals: [
      { target: 'wing', position: [0, 0.43, -0.66], rotation: [UP, 0, Math.PI], size: [0.46, 0.115], text: SPONSOR },
      { target: 'nose', position: [0, 0.12, 0.645], rotation: [UP, 0, 0], size: [0.4, 0.17], depth: 0.16, text: SAYING, fixed: true },
      { target: 'tub', position: [0, 0.18, 0.37], rotation: [UP, 0, 0], size: [0.12, 0.12], text: NUMBER, number: true },
      ...[1, -1].flatMap((side): Decal[] => {
        const target = side > 0 ? 'podLeft' : 'podRight'
        const turn: [number, number, number] = [0, (side * Math.PI) / 2, 0]
        return [
          { target, position: [side * 0.25, 0.098, 0.04], rotation: turn, size: [0.09, 0.09], text: NUMBER, number: true },
          { target, position: [side * 0.25, 0.095, -0.16], rotation: turn, size: [0.22, 0.055], text: SECOND_SPONSOR },
        ]
      }),
    ],
  },
  {
    id: 'supersport',
    name: 'Supersport',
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
