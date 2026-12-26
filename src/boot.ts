import './style.css'

import('./main.ts').catch((error) => {
  console.error('Spelet kunde inte starta', error)
  const message = document.createElement('p')
  message.id = 'boot-error'
  message.textContent = 'Spelet kunde inte starta. Ladda om sidan.'
  document.body.append(message)
})
