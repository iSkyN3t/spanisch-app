import { useRef, useState } from 'react'
import { speak, stopSpeaking } from '../tts'
import { useVoices } from './Voices'

const TARGETS = [
  { s: 'Buenos días.', tip: 'Weiches d in „días“' },
  { s: 'Me llamo Marta y vivo en Palma.', tip: 'll wie j in „ja“, v wie weiches b' },
  { s: 'Quiero un café con leche, por favor.', tip: 'qu = k, Betonung auf „ca-FÉ“' },
  { s: 'El perro de Roberto corre muy rápido.', tip: 'rr und r am Wortanfang gerollt' },
  { s: 'Necesito cinco cervezas.', tip: 'c vor e/i und z wie englisches „th“' },
  { s: 'Juan trabaja en el hospital de Gijón.', tip: 'j und g vor e/i wie „ch“ in „Bach“, h stumm' },
]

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

function Target({ s, tip, index }: { s: string; tip: string; index: number }) {
  const { voiceA } = useVoices()
  const [heard, setHeard] = useState('')
  const [status, setStatus] = useState('')
  const [listening, setListening] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recUrl, setRecUrl] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const recog = useRef<SpeechRecognitionLite | null>(null)

  const listen = () => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Ctor) return setStatus('Spracherkennung ist hier nicht verfügbar.')
    stopSpeaking()
    const r = new Ctor()
    r.lang = 'es-ES'
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    r.onresult = (e) => {
      let txt = ''
      for (let k = 0; k < e.results.length; k++) txt += e.results[k][0].transcript
      setHeard(txt)
    }
    r.onerror = (e) => setStatus(`Fehler der Spracherkennung: ${e.error}`)
    r.onend = () => setListening(false)
    recog.current = r
    setHeard('')
    setStatus('')
    setListening(true)
    try { r.start() } catch (err) { setStatus(String(err)); setListening(false) }
  }

  const record = async () => {
    if (recording) return recorder.current?.stop()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      const chunks: Blob[] = []
      mr.ondataavailable = (e) => chunks.push(e.data)
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        if (recUrl) URL.revokeObjectURL(recUrl)
        setRecUrl(URL.createObjectURL(new Blob(chunks, { type: mr.mimeType })))
        setRecording(false)
      }
      recorder.current = mr
      mr.start()
      setRecording(true)
    } catch (err) {
      setStatus(`Aufnahme nicht möglich: ${err}`)
    }
  }

  const compare = async () => {
    stopSpeaking()
    await speak(s, voiceA, 0.85)
    if (recUrl) new Audio(recUrl).play()
  }

  const ok = heard ? matchWords(s, heard) : []
  const score = ok.length ? Math.round((ok.filter(Boolean).length / ok.length) * 100) : null

  return (
    <section className="card" data-fb={`sprechen.satz.${index + 1}`}>
      <p className="sentence big">
        {heard
          ? s.split(' ').map((w, k) => <span key={k} className={ok[k] ? 'hit' : 'miss'}>{w} </span>)
          : s}
      </p>
      <p className="note">{tip}</p>
      <div className="row wrap">
        <button className="secondary" onClick={() => { stopSpeaking(); speak(s, voiceA, 0.85) }}>▶︎ Anhören</button>
        <button className="primary" disabled={listening} onClick={listen}>{listening ? 'Ich höre zu …' : '🎙 Sprechen & prüfen'}</button>
        <button className="secondary" onClick={record}>{recording ? '■ Aufnahme stoppen' : '● Aufnehmen'}</button>
        {recUrl && <button className="secondary" onClick={compare}>Vergleichen</button>}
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
        <b>Aufnehmen & Vergleichen:</b> Erst die Vorlage, dann deine eigene Aufnahme.
      </p>
      {!recognitionAvailable() && <p className="error">Spracherkennung wird in diesem Modus nicht angeboten. Nachsprechen mit Aufnahme funktioniert trotzdem.</p>}
      {TARGETS.map((t, i) => (
        <Target key={i} index={i} {...t} />
      ))}
    </div>
  )
}
