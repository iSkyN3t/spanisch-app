// Sprachausgabe über die eingebauten Stimmen des Geräts (Web Speech API).
import { useEffect, useState } from 'react'
import { log } from './log'
import { readStored, useStored } from './store'

const NOVELTY = ['eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley', 'abuel', 'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'good news', 'jester', 'organ', 'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox', 'fred', 'junior', 'kathy', 'ralph']

export type VoiceInfo = { voice: SpeechSynthesisVoice; quality: 'Premium' | 'Erweitert' | 'Standard' | 'Spaßstimme'; spain: boolean }

export function classify(v: SpeechSynthesisVoice): VoiceInfo {
  const id = `${v.name} ${v.voiceURI}`.toLowerCase()
  let quality: VoiceInfo['quality'] = 'Standard'
  if (NOVELTY.some((n) => id.includes(n))) quality = 'Spaßstimme'
  else if (id.includes('premium')) quality = 'Premium'
  else if (id.includes('enhanced') || id.includes('erweitert')) quality = 'Erweitert'
  return { voice: v, quality, spain: v.lang.replace('_', '-').toLowerCase() === 'es-es' }
}

const RANK = { Premium: 0, Erweitert: 1, Standard: 2, 'Spaßstimme': 3 }

let logged = false

export function loadSpanishVoices(): Promise<VoiceInfo[]> {
  const pick = () =>
    speechSynthesis
      .getVoices()
      .filter((v) => v.lang.toLowerCase().startsWith('es'))
      .map(classify)
      .sort((a, b) => Number(b.spain) - Number(a.spain) || RANK[a.quality] - RANK[b.quality] || a.voice.name.localeCompare(b.voice.name))
  return new Promise((resolve) => {
    const finish = () => {
      const list = pick()
      if (!logged) {
        logged = true
        log('stimmen', list.filter((v) => v.quality !== 'Spaßstimme').map((v) => `${v.voice.name}|${v.voice.lang}|${v.voice.voiceURI}`))
      }
      resolve(list)
    }
    if (pick().length) return finish()
    speechSynthesis.addEventListener('voiceschanged', finish, { once: true })
    setTimeout(finish, 2000)
  })
}

/** Zentral eingestelltes Sprechtempo (1 = normal). */
export const SPEED_KEY = 'tts.speed'
export const DEFAULT_SPEED = 0.9
export const getSpeed = () => readStored<number>(SPEED_KEY, DEFAULT_SPEED)
export const useSpeed = () => useStored<number>(SPEED_KEY, DEFAULT_SPEED)

export function speak(text: string, voice: SpeechSynthesisVoice | undefined, opts: { rate?: number; pitch?: number } = {}): Promise<void> {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? 'es-ES'
    u.rate = opts.rate ?? getSpeed()
    u.pitch = opts.pitch ?? 1
    u.onend = () => resolve()
    u.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') log('tts-fehler', e.error)
      resolve()
    }
    speechSynthesis.speak(u)
  })
}

export function stopSpeaking() {
  speechSynthesis.cancel()
}

/** Gewählte Stimmen. Ist nur eine gute Stimme vorhanden, spricht Person B mit tieferer Tonlage. */
export function useVoices() {
  const [voices, setVoices] = useState<VoiceInfo[]>([])
  const [uriA, setUriA] = useStored('tts.voiceA', '')
  const [uriB, setUriB] = useStored('tts.voiceB', '')
  useEffect(() => {
    loadSpanishVoices().then(setVoices)
  }, [])
  const byUri = (u: string) => voices.find((v) => v.voice.voiceURI === u)?.voice
  const good = voices.filter((v) => v.quality !== 'Spaßstimme')
  const voiceA = byUri(uriA) ?? good[0]?.voice
  const voiceB = byUri(uriB) ?? good.find((v) => v.voice !== voiceA && v.spain)?.voice ?? voiceA
  const pitchB = voiceB === voiceA ? 0.75 : 1
  return { voices, voiceA, voiceB, pitchB, setUriA, setUriB }
}

// ---- Einfache Sprachausgabe ohne Hook (für Lektionen/Übungen) ----
let cache: VoiceInfo[] = []
export function warmVoices() {
  loadSpanishVoices().then((v) => (cache = v))
}

function resolveVoices() {
  const uriA = readStored('tts.voiceA', '')
  const uriB = readStored('tts.voiceB', '')
  const byUri = (u: string) => cache.find((v) => v.voice.voiceURI === u)?.voice
  const good = cache.filter((v) => v.quality !== 'Spaßstimme')
  const a = byUri(uriA) ?? good[0]?.voice
  const b = byUri(uriB) ?? good.find((v) => v.voice !== a && v.spain)?.voice ?? a
  return { a, b, pitchB: a === b ? 0.75 : 1 }
}

/** Spanisch vorlesen mit Stimme 1 oder 2 (aus den Einstellungen). */
export function sayEs(text: string, who: 1 | 2 = 1, opts: { rate?: number; interrupt?: boolean } = {}) {
  if (opts.interrupt !== false) stopSpeaking()
  const { a, b, pitchB } = resolveVoices()
  return speak(text, who === 1 ? a : b, { rate: opts.rate, pitch: who === 1 ? 1 : pitchB })
}
