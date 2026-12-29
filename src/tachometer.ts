import type { EngineState } from './drivetrain.ts'

const SIZE = 240
const MAX_RPM = 9 // tusental varv
const REDLINE = 7.5
const START_ANGLE = Math.PI * 0.75
const SWEEP = Math.PI * 1.5
const NEEDLE_RESPONSE = 14 // hur snabbt nålen följer med

export interface Tachometer {
  update(engine: EngineState, speed: number, dt: number): void
}

export function createTachometer(canvas: HTMLCanvasElement): Tachometer {
  const ratio = Math.min(devicePixelRatio, 2)
  canvas.width = canvas.height = SIZE * ratio
  const context = canvas.getContext('2d')!
  context.scale(ratio, ratio)
  const center = SIZE / 2
  let shown = 0

  const angle = (thousands: number): number => START_ANGLE + (thousands / MAX_RPM) * SWEEP

  function arc(from: number, to: number, radius: number, width: number, color: string): void {
    context.beginPath()
    context.arc(center, center, radius, angle(from), angle(to))
    context.lineWidth = width
    context.strokeStyle = color
    context.stroke()
  }

  function text(value: string, x: number, y: number, size: number, color = '#fff'): void {
    context.font = `italic 700 ${size}px system-ui, sans-serif`
    context.fillStyle = color
    context.fillText(value, x, y)
  }

  function update(engine: EngineState, speed: number, dt: number): void {
    shown += (engine.rpm * MAX_RPM - shown) * (1 - Math.exp(-NEEDLE_RESPONSE * dt))
    const hot = shown >= REDLINE

    context.clearRect(0, 0, SIZE, SIZE)
    context.textAlign = 'center'
    context.textBaseline = 'middle'

    context.beginPath()
    context.arc(center, center, 116, 0, Math.PI * 2)
    context.fillStyle = '#10141cdd'
    context.fill()
    context.lineWidth = 3
    context.strokeStyle = hot ? '#ff3b30' : '#ffffff40'
    context.stroke()

    arc(0, MAX_RPM, 102, 10, '#ffffff1f')
    arc(REDLINE, MAX_RPM, 102, 10, '#ff3b3066')
    context.shadowColor = hot ? '#ff3b30' : '#29d3ff'
    context.shadowBlur = 16
    if (shown > 0.05) arc(0, shown, 102, 10, hot ? '#ff3b30' : '#29d3ff')
    context.shadowBlur = 0

    // Delstreck varje halvt tusental, längre vid de hela.
    for (let half = 0; half <= MAX_RPM * 2; half++) {
      const a = angle(half / 2)
      const from = half % 2 ? 93 : 90
      context.beginPath()
      context.moveTo(center + Math.cos(a) * from, center + Math.sin(a) * from)
      context.lineTo(center + Math.cos(a) * 96, center + Math.sin(a) * 96)
      context.lineWidth = half % 2 ? 1 : 2
      context.strokeStyle = half / 2 >= REDLINE ? '#ff6b61' : '#ffffffc0'
      context.stroke()
    }

    for (let i = 0; i <= MAX_RPM; i++) {
      const a = angle(i)
      text(String(i), center + Math.cos(a) * 78, center + Math.sin(a) * 78, 14, i >= REDLINE ? '#ff6b61' : '#fff')
    }

    const a = angle(shown)
    context.beginPath()
    context.moveTo(center + Math.cos(a) * 58, center + Math.sin(a) * 58)
    context.lineTo(center + Math.cos(a) * 96, center + Math.sin(a) * 96)
    context.lineWidth = 4
    context.strokeStyle = '#ff9f0a'
    context.stroke()

    text(engine.gear, center, center - 30, 34, '#ffd60a')
    text(String(Math.round(Math.abs(speed) * 3.6)), center, center + 12, 46)
    text('km/h', center, center + 42, 13, '#ffffffa0')
    text(engine.running ? 'x1000 v/min' : 'MOTOR AV', center, center + 82, 11, engine.running ? '#ffffff80' : '#30d158')
  }

  return { update }
}
