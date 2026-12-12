import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { log } from './log'
import { warmVoices } from './tts'
import './styles.css'

registerSW({ immediate: true })
warmVoices()
navigator.storage?.persist?.().then((p) => log('speicher-dauerhaft', p)).catch(() => {})
log('start', { build: __BUILD__, standalone: navigator.standalone === true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
