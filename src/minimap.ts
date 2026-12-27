// Liten karta över banan med den egna bilens läge och riktning.
import { createProjection, type MapPoint } from './minimapProjection.ts'
import type { Layout } from './trackBuilder.ts'

const SIZE = 180
const PADDING = 18
const ARROW = 8

export interface Minimap {
  /** `dx` och `dz` är bilens färdriktning. */
  update(x: number, z: number, dx: number, dz: number): void
}

function createCanvas(ratio: number, target = document.createElement('canvas')) {
  target.width = target.height = SIZE * ratio
  const context = target.getContext('2d')!
  context.scale(ratio, ratio)
  return { canvas: target, context }
}

export function createMinimap(canvas: HTMLCanvasElement, layout: Layout): Minimap {
  const ratio = Math.min(devicePixelRatio, 2)
  const { context } = createCanvas(ratio, canvas)
  const project = createProjection(layout.path, SIZE, PADDING)

  // Banan ritas en gång och kopieras sedan in varje bildruta.
  const track = createCanvas(ratio)
  const line = (points: MapPoint[], width: number, color: string): void => {
    track.context.beginPath()
    for (const p of points) track.context.lineTo(p.x, p.y)
    track.context.lineWidth = width
    track.context.lineJoin = track.context.lineCap = 'round'
    track.context.strokeStyle = color
    track.context.stroke()
  }
  const road = layout.path.map((p) => project(p.x, p.z))
  line(road, 11, '#10141ccc')
  line(road, 6, '#fff')
  const { startLine, finish } = layout
  for (const [gate, color] of [[startLine, '#30d158'], [finish, '#ff3b30']] as const) {
    // Tvärstreck över vägen. På varvbanor är mål samma linje som start.
    line([-1, 1].map((side) => {
      const centre = project(gate.x, gate.z)
      return { x: centre.x + side * gate.dz * ARROW, y: centre.y - side * gate.dx * ARROW }
    }), 3, color)
  }

  function update(x: number, z: number, dx: number, dz: number): void {
    context.clearRect(0, 0, SIZE, SIZE)
    context.drawImage(track.canvas, 0, 0, SIZE, SIZE)

    const p = project(x, z)
    context.save()
    context.translate(p.x, p.y)
    context.rotate(Math.atan2(-dx, dz)) // pilen pekar uppåt före vridningen
    context.beginPath()
    context.moveTo(0, -ARROW)
    context.lineTo(ARROW * 0.75, ARROW * 0.7)
    context.lineTo(-ARROW * 0.75, ARROW * 0.7)
    context.closePath()
    context.fillStyle = '#ffd60a'
    context.strokeStyle = '#10141c'
    context.lineWidth = 2
    context.fill()
    context.stroke()
    context.restore()
  }

  return { update }
}
