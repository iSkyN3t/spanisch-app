// Spracherkennung (es-ES) mit den Erfahrungen aus dem Technik-Test:
// kurze Pause nach der Sprachausgabe, nur eine Erkennung gleichzeitig, einmaliger Neustart bei 'aborted'.
import { useState } from 'react'
import { stopSpeaking } from './tts'
import { log } from './log'

export const recognitionAvailable = () => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

const ERRORS: Record<string, string> = {
  'no-speech': 'Nichts gehört. Tippe und sprich direkt danach.',
  aborted: 'Die Erkennung wurde vom iPhone abgebrochen. Bitte noch einmal versuchen.',
  'not-allowed': 'Kein Zugriff auf Mikrofon/Spracherkennung. Bitte in den iPhone-Einstellungen erlauben.',
  'service-not-allowed': 'Spracherkennung ist nicht erlaubt (Einstellungen → Siri/Diktierfunktion prüfen).',
  'audio-capture': 'Kein Mikrofon verfügbar. Läuft gerade eine Aufnahme oder ein Anruf?',
  network: 'Für die Spracherkennung wird Internet benötigt.',
}

let active: SpeechRecognitionLite | null = null
export const abortRecognition = () => active?.abort()
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Jeder Start/Abbruch erhöht den Zähler; Ereignisse älterer Erkennungen werden ignoriert. */
let generation = 0

export function useRecognition(tag: string) {
  const [heard, setHeard] = useState('')
  const [error, setError] = useState('')
  const [listening, setListening] = useState(false)

  const listen = async (attempt = 1): Promise<void> => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Ctor) return setError('Spracherkennung ist hier nicht verfügbar.')
    const gen = ++generation
    stopSpeaking()
    active?.abort()
    setHeard('')
    setError('')
    setListening(true)
    await wait(300)
    if (gen !== generation) return
    const r = new Ctor()
    r.lang = 'es-ES'
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    let got = false
    let retrying = false
    r.onresult = (e) => {
      if (gen !== generation) return
      got = true
      let txt = ''
      for (let k = 0; k < e.results.length; k++) txt += e.results[k][0].transcript
      setHeard(txt)
    }
    r.onerror = (e) => {
      log('erkennung-fehler', { tag, error: e.error, attempt, got })
      if (gen !== generation) return
      if (e.error === 'aborted' && !got && attempt < 2) {
        retrying = true
        setTimeout(() => listen(attempt + 1), 400)
        return
      }
      if (!got) setError(ERRORS[e.error] ?? `Fehler der Spracherkennung: ${e.error}`)
    }
    r.onend = () => {
      if (active === r) active = null
      if (!retrying && gen === generation) setListening(false)
    }
    active = r
    try {
      r.start()
    } catch (err) {
      log('erkennung-startfehler', String(err))
      setError(String(err))
      setListening(false)
    }
  }

  /** Laufende Aufnahme abbrechen (ohne Auswertung). */
  const cancel = () => {
    generation++
    active?.abort()
    active = null
    setHeard('')
    setError('')
    setListening(false)
    log('erkennung-abgebrochen', { tag })
  }

  return { heard, error, listening, listen, cancel, reset: () => { setHeard(''); setError('') } }
}

const normWords = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zñ0-9 ]/g, ' ').split(/\s+/).filter(Boolean)

/** Markiert, welche Zielwörter in der Erkennung vorkommen (längste gemeinsame Teilfolge). */
export function matchWords(target: string, heard: string): boolean[] {
  const t = normWords(target)
  const h = normWords(heard)
  const dp = Array.from({ length: t.length + 1 }, () => new Array<number>(h.length + 1).fill(0))
  for (let i = t.length - 1; i >= 0; i--)
    for (let j = h.length - 1; j >= 0; j--) dp[i][j] = t[i] === h[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const ok = new Array<boolean>(t.length).fill(false)
  let i = 0
  let j = 0
  while (i < t.length && j < h.length) {
    if (t[i] === h[j]) { ok[i] = true; i++; j++ }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++
    else j++
  }
  return ok
}
