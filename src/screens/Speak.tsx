import { useState } from 'react'
import { speak, stopSpeaking, useVoices } from '../tts'
import { decode, pickMimeType, playBuffer, unlockAudio } from '../audio'
import { log } from '../log'

const TARGETS = [
  { s: 'Buenos días.', tip: 'Weiches d in „días“' },
  { s: 'Me llamo Marta y vivo en Palma.', tip: 'll wie j in „ja“, v wie weiches b' },
  { s: 'Quiero un café con leche, por favor.', tip: 'qu = k, Betonung auf „ca-FÉ“' },
  { s: 'El perro de Roberto corre muy rápido.', tip: 'rr und r am Wortanfang gerollt' },
  { s: 'Necesito cinco cervezas.', tip: 'c vor e/i und z wie englisches „th“' },
  { s: 'Juan trabaja en el hospital de Gijón.', tip: 'j und g vor e/i wie „ch“ in „Bach“, h stumm' },
]

const ERRORS: Record<string, string> = {
  'no-speech': 'Nichts gehört. Tippe und sprich direkt danach.',
  aborted: 'Die Erkennung wurde vom iPhone abgebrochen. Bitte noch einmal versuchen.',
  'not-allowed': 'Kein Zugriff auf Mikrofon/Spracherkennung. Bitte in den iPhone-Einstellungen erlauben.',
  'service-not-allowed': 'Spracherkennung ist nicht erlaubt (Einstellungen → Siri/Diktierfunktion prüfen).',
  'audio-capture': 'Kein Mikrofon verfügbar. Läuft gerade eine Aufnahme oder ein Anruf?',
  network: 'Für die Spracherkennung wird Internet benötigt.',
}

const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zñ ]/g, ' ').split(/\s+/).filter(Boolean)

/** Markiert, welche Zielwörter in der Erkennung vorkommen (längste gemeinsame Teilfolge). */
function matchWords(target: string, heard: string): boolean[] {
  const t = norm(target)
  const h = norm(heard)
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

export const recognitionAvailable = () => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

// Es darf immer nur eine Erkennung bzw. Aufnahme gleichzeitig laufen.
let activeRecognizer: SpeechRecognitionLite | null = null
let activeRecorder: MediaRecorder | null = null
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function Target({ s, tip, index }: { s: string; tip: string; index: number }) {
  const { voiceA } = useVoices()
  const [heard, setHeard] = useState('')
  const [status, setStatus] = useState('')
  const [listening, setListening] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recBuf, setRecBuf] = useState<AudioBuffer | null>(null)
  const tag = `satz${index + 1}`

  const listen = async (attempt = 1): Promise<void> => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Ctor) return setStatus('Spracherkennung ist hier nicht verfügbar.')
    stopSpeaking()
    activeRecognizer?.abort()
    activeRecorder?.stop()
    setHeard('')
    setStatus('')
    setListening(true)
    await wait(300) // iOS braucht nach der Sprachausgabe einen Moment, um das Mikrofon freizugeben

    const r = new Ctor()
    r.lang = 'es-ES'
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    let gotResult = false
    let retrying = false
    r.onresult = (e) => {
      gotResult = true
      let txt = ''
      for (let k = 0; k < e.results.length; k++) txt += e.results[k][0].transcript
      setHeard(txt)
    }
    r.onerror = (e) => {
      log('erkennung-fehler', { tag, error: e.error, attempt, gotResult })
      if (e.error === 'aborted' && !gotResult && attempt < 2) {
        retrying = true
        setTimeout(() => listen(attempt + 1), 400)
        return
      }
      if (!gotResult) setStatus(ERRORS[e.error] ?? `Fehler der Spracherkennung: ${e.error}`)
    }
    r.onend = () => {
      log('erkennung-ende', { tag, attempt, gotResult })
      if (activeRecognizer === r) activeRecognizer = null
      if (!retrying) setListening(false)
    }
    activeRecognizer = r
    try {
      r.start()
      log('erkennung-start', { tag, attempt })
    } catch (err) {
      log('erkennung-startfehler', String(err))
      setStatus(String(err))
      setListening(false)
    }
  }

  const record = async () => {
    unlockAudio()
    if (recording) return activeRecorder?.stop()
    stopSpeaking()
    activeRecognizer?.abort()
    setStatus('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = pickMimeType()
      const mr = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      const chunks: Blob[] = []
      mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
      mr.onerror = (e) => log('aufnahme-fehler', String((e as unknown as { error?: unknown }).error ?? e.type))
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        if (activeRecorder === mr) activeRecorder = null
        setRecording(false)
        const blob = new Blob(chunks, { type: mr.mimeType })
        log('aufnahme-stopp', { tag, mime: mr.mimeType, bytes: blob.size, chunks: chunks.length })
        if (!blob.size) return setStatus('Die Aufnahme ist leer. Bitte noch einmal versuchen.')
        try {
          setRecBuf(await decode(blob))
        } catch (err) {
          log('aufnahme-dekodierfehler', String(err))
          setStatus('Die Aufnahme konnte nicht gelesen werden. Bitte noch einmal versuchen.')
        }
      }
      activeRecorder = mr
      mr.start(250) // in kleinen Stücken, damit auch kurze Aufnahmen Daten liefern
      setRecording(true)
      log('aufnahme-start', { tag, mime: mr.mimeType })
    } catch (err) {
      log('aufnahme-startfehler', String(err))
      setStatus(`Aufnahme nicht möglich: ${err}`)
    }
  }

  const playMine = () => {
    stopSpeaking()
    if (recBuf) playBuffer(recBuf)
  }

  const compare = async () => {
    unlockAudio()
    stopSpeaking()
    await speak(s, voiceA)
    await wait(300)
    if (recBuf) await playBuffer(recBuf)
  }

  const ok = heard ? matchWords(s, heard) : []
  const score = ok.length ? Math.round((ok.filter(Boolean).length / ok.length) * 100) : null

  return (
    <section className="card" data-fb={`sprechen.${tag}`}>
      <p className="sentence big">
        {heard ? s.split(' ').map((w, k) => <span key={k} className={ok[k] ? 'hit' : 'miss'}>{w} </span>) : s}
      </p>
      <p className="note">{tip}</p>
      <div className="row wrap">
        <button className="secondary" onClick={() => { unlockAudio(); stopSpeaking(); speak(s, voiceA) }}>▶︎ Anhören</button>
        <button className="primary" disabled={listening || recording} onClick={() => listen()}>{listening ? 'Ich höre zu …' : '🎙 Sprechen & prüfen'}</button>
      </div>
      <div className="row wrap">
        <button className={recording ? 'primary' : 'secondary'} disabled={listening} onClick={record}>{recording ? '■ Aufnahme stoppen' : '● Aufnehmen'}</button>
        {recBuf && !recording && <button className="secondary" onClick={playMine}>▶︎ Meine Aufnahme</button>}
        {recBuf && !recording && <button className="secondary" onClick={compare}>Vorlage + ich</button>}
      </div>
      {heard && (
        <p className="result">
          Erkannt: „{heard}“ {score !== null && <b>· {score} % verstanden</b>}
        </p>
      )}
      {status && <p className="error">{status}</p>}
    </section>
  )
}

export default function Speak() {
  return (
    <div className="screen">
      <h1>Aussprache</h1>
      <p className="note">
        <b>Sprechen & prüfen:</b> Die Spracherkennung zeigt, welche Wörter verstanden wurden (grün) und welche nicht (rot).
        <br />
        <b>Aufnehmen:</b> Antippen, sprechen, wieder antippen. Danach eigene Aufnahme anhören oder direkt mit der Vorlage vergleichen.
      </p>
      {!recognitionAvailable() && <p className="error">Spracherkennung wird in diesem Modus nicht angeboten. Nachsprechen mit Aufnahme funktioniert trotzdem.</p>}
      {TARGETS.map((t, i) => (
        <Target key={i} index={i} {...t} />
      ))}
    </div>
  )
}
