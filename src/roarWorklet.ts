// Kör F1-ljudet (roarCore.ts) i webbläsarens ljudtråd.
import { createRoar, type Roar, type RoarLoop } from './roarCore.ts'

declare const sampleRate: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, processor: unknown): void

class RoarProcessor extends AudioWorkletProcessor {
  private roar: Roar | null = null

  constructor() {
    super()
    this.port.onmessage = (event: MessageEvent<RoarLoop[]>) => (this.roar = createRoar(sampleRate, event.data))
  }

  static get parameterDescriptors(): { name: string; defaultValue: number }[] {
    return ['rev', 'load', 'active'].map((name) => ({ name, defaultValue: 0 })).concat({ name: 'pitch', defaultValue: 1 })
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean {
    // Räknar inte i onödan när en annan motor är vald.
    if (this.roar && parameters.active[0] > 0) {
      this.roar.render(outputs[0][0], { rev: parameters.rev[0], load: parameters.load[0], pitch: parameters.pitch[0] })
    }
    return true
  }
}

registerProcessor('roar', RoarProcessor)
