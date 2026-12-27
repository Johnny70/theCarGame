// Flyttar markeringen i menyn efter hur knapparna ligger på skärmen: upp och ned byter rad,
// vänster och höger går inom raden.
export type Direction = 'up' | 'down' | 'left' | 'right'

export interface Box {
  x: number // mittpunkt
  y: number
}

const SAME_ROW = 4 // pixlar

/** Index för knappen som ska markeras härnäst. Går runt i ändarna. */
export function nextButton(boxes: readonly Box[], current: number, direction: Direction): number {
  const from = boxes[current]
  const sameRow = (a: Box, b: Box): boolean => Math.abs(a.y - b.y) < SAME_ROW
  const indices = boxes.map((_, i) => i)

  if (direction === 'left' || direction === 'right') {
    const row = indices.filter((i) => sameRow(boxes[i], from)).sort((a, b) => boxes[a].x - boxes[b].x)
    const step = direction === 'right' ? 1 : -1
    return row[(row.indexOf(current) + step + row.length) % row.length]
  }

  const sign = direction === 'down' ? 1 : -1
  const beyond = indices.filter((i) => !sameRow(boxes[i], from) && (boxes[i].y - from.y) * sign > 0)
  // Slut på rader: börja om från andra änden.
  const pool = beyond.length ? beyond : indices.filter((i) => !sameRow(boxes[i], from))
  if (!pool.length) return current
  const rowY = direction === 'down' ? Math.min : Math.max
  const target = rowY(...pool.map((i) => boxes[i].y))
  const row = pool.filter((i) => Math.abs(boxes[i].y - target) < SAME_ROW)
  return row.reduce((best, i) => (Math.abs(boxes[i].x - from.x) < Math.abs(boxes[best].x - from.x) ? i : best))
}
