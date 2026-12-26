import { MEDALS } from './config.ts'

export interface Medal {
  name: string
  color: string
  time: number
}

/** Medaljerna från bäst till sämst. */
export const MEDAL_LIST: readonly Medal[] = [
  { name: 'Guld', color: '#ffd60a', time: MEDALS.gold },
  { name: 'Silver', color: '#d7dde5', time: MEDALS.silver },
  { name: 'Brons', color: '#d9925b', time: MEDALS.bronze },
]

export function medalFor(time: number): Medal | null {
  return MEDAL_LIST.find((medal) => time <= medal.time) ?? null
}
