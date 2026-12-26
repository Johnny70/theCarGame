import type { TrackDef } from './tracks.ts'

export interface Medal {
  name: string
  color: string
  time: number
}

/** Banans medaljer från bäst till sämst. */
export function medalList({ medals }: TrackDef): Medal[] {
  return [
    { name: 'Guld', color: '#ffd60a', time: medals.gold },
    { name: 'Silver', color: '#d7dde5', time: medals.silver },
    { name: 'Brons', color: '#d9925b', time: medals.bronze },
  ]
}

export function medalFor(track: TrackDef, time: number): Medal | null {
  return medalList(track).find((medal) => time <= medal.time) ?? null
}
