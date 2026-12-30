import './style.css'
import { preload, PRELOAD } from './preload.ts'

const loading = document.querySelector<HTMLElement>('#loading')!
const bar = loading.querySelector('progress')!
const label = loading.querySelector('span')!
// Filerna fyller stapeln till hit; resten är själva spelet, som inte går att mäta.
const FILES_SHARE = 0.8

async function start(): Promise<void> {
  await preload(PRELOAD, import.meta.env.BASE_URL, (part) => {
    bar.value = part * FILES_SHARE
    label.textContent = `Laddar ${Math.round(bar.value * 100)} %`
  })
  label.textContent = 'Startar motorn…'
  await import('./main.ts')
  loading.hidden = true
}

start().catch((error) => {
  loading.hidden = true
  console.error('Spelet kunde inte starta', error)
  const message = document.createElement('p')
  message.id = 'boot-error'
  message.textContent = 'Spelet kunde inte starta. Ladda om sidan.'
  document.body.append(message)
})
