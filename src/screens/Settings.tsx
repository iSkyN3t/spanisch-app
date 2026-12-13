import { useRef, useState } from 'react'
import { saveExport, importData } from '../backup'
import { navigate } from '../router'
import { flushQueue, queueLength, REPO } from '../feedback'
import { useStored } from '../store'
import { DEFAULT_SPEED, speak, stopSpeaking, useSpeed, useVoices } from '../tts'

const SPEED_PRESETS = [
  { v: 0.6, label: 'Sehr langsam' },
  { v: 0.75, label: 'Langsam' },
  { v: 0.9, label: 'Etwas langsamer' },
  { v: 1, label: 'Normal' },
]

export default function Settings() {
  const [name, setName] = useStored('feedback.name', '')
  const [token, setToken] = useStored('feedback.token', '')
  const [speed, setSpeed] = useSpeed()
  const { voices, voiceA, voiceB, setUriA, setUriB } = useVoices()
  const [msg, setMsg] = useState('')
  const [goal, setGoal] = useStored('goal.minutes', 90)
  const [unlockAll, setUnlockAll] = useStored('course.unlockAll', false)
  const [backupMsg, setBackupMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const doExport = async () => {
    try {
      await saveExport()
      setBackupMsg('Sicherung erstellt.')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setBackupMsg(`Fehler: ${(e as Error).message}`)
    }
  }
  const doImport = async (f: File | undefined) => {
    if (!f) return
    if (!confirm('Der aktuelle Lernstand auf diesem Gerät wird durch die Sicherung ersetzt. Fortfahren?')) return
    try {
      const r = await importData(await f.text())
      setBackupMsg(`Wiederhergestellt: ${r.lessons} Lektionen, ${r.cards} Karten.`)
    } catch (e) {
      setBackupMsg(`Fehler: ${(e as Error).message}`)
    }
  }
  const [pending, setPending] = useState(queueLength())

  const check = async () => {
    setMsg('Prüfe …')
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}`, { headers: { Authorization: `Bearer ${token.trim()}` } })
      setMsg(res.ok ? '✓ Zugangsschlüssel funktioniert.' : `✗ GitHub antwortet ${res.status}. Schlüssel prüfen.`)
    } catch {
      setMsg('✗ Keine Verbindung.')
    }
  }

  const flush = async () => {
    const n = await flushQueue()
    setPending(queueLength())
    setMsg(`${n} Feedback(s) gesendet.`)
  }

  const listed = voices.filter((v) => v.quality !== 'Spaßstimme')
  const select = (value: string, onChange: (u: string) => void) => (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {listed.map((v) => (
        <option key={v.voice.voiceURI} value={v.voice.voiceURI}>
          {v.voice.name} – {v.voice.lang} – {v.quality}
        </option>
      ))}
    </select>
  )
  const probe = (v?: SpeechSynthesisVoice) => {
    stopSpeaking()
    speak('Buenos días. Hoy aprendemos español paso a paso.', v)
  }

  return (
    <div className="screen">
      <h1>Einstellungen</h1>

      <section className="card" data-fb="einstellungen.sprachausgabe">
        <h2>Sprachausgabe</h2>
        <label>
          Sprechtempo: <b>{Math.round(speed * 100)} %</b>
          <input type="range" min={0.5} max={1.2} step={0.05} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
        <div className="chips">
          {SPEED_PRESETS.map((p) => (
            <button key={p.v} className={Math.abs(p.v - speed) < 0.01 ? 'chip active' : 'chip'} onClick={() => setSpeed(p.v)}>
              {p.label}
            </button>
          ))}
        </div>
        <label>Stimme 1 (Erzähler, Person A){select(voiceA?.voiceURI ?? '', setUriA)}</label>
        <label>Stimme 2 (Person B im Dialog){select(voiceB?.voiceURI ?? '', setUriB)}</label>
        <p className="note">Wenn beide Stimmen gleich sind, spricht Person B automatisch tiefer. Standard-Tempo: {Math.round(DEFAULT_SPEED * 100)} %.</p>
        <div className="row wrap">
          <button className="secondary" onClick={() => probe(voiceA)}>▶︎ Stimme 1</button>
          <button className="secondary" onClick={() => probe(voiceB)}>▶︎ Stimme 2</button>
        </div>
      </section>

      <section className="card">
        <h2>Lernen</h2>
        <label>
          Tagesziel: <b>{goal} min</b>
          <input type="range" min={15} max={180} step={15} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
        </label>
        <label className="check">
          <input type="checkbox" checked={unlockAll} onChange={(e) => setUnlockAll(e.target.checked)} /> Alle Lektionen freischalten (bei Vorkenntnissen)
        </label>
        <p className="note">Normalerweise wird jede Lektion erst nach dem bestandenen Test der vorherigen freigeschaltet. Bei Vorkenntnissen ist der Einstufungstest der bessere Weg: Er markiert nur die Kapitel als erledigt, die wirklich sitzen.</p>
        <button className="secondary wide" onClick={() => navigate('/einstufung')}>Einstufungstest</button>
      </section>

      <section className="card">
        <h2>Datensicherung</h2>
        <p className="note">Der Lernstand liegt nur auf diesem iPhone. Sichere ihn regelmäßig, z. B. in iCloud Drive („In Dateien sichern“).</p>
        <div className="row wrap">
          <button className="secondary" onClick={doExport}>Lernstand exportieren</button>
          <button className="secondary" onClick={() => fileRef.current?.click()}>Sicherung importieren</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => doImport(e.target.files?.[0])} />
        </div>
        {backupMsg && <p className="result">{backupMsg}</p>}
      </section>

      <section className="card">
        <h2>Feedback</h2>
        <label>
          Dein Name (steht bei jedem Feedback)
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Vorname" />
        </label>
        <label>
          GitHub-Zugangsschlüssel
          <input type="password" value={token} onChange={(e) => setToken(e.target.value.trim())} placeholder="github_pat_…" autoComplete="off" />
        </label>
        <p className="note">Der Schlüssel bleibt nur auf diesem Gerät gespeichert. An jedes Feedback wird automatisch ein kurzes Diagnose-Protokoll angehängt.</p>
        <div className="row wrap">
          <button className="secondary" disabled={!token} onClick={check}>Schlüssel testen</button>
          <button className="secondary" disabled={!pending} onClick={flush}>Warteschlange senden ({pending})</button>
        </div>
        {msg && <p className="result">{msg}</p>}
      </section>

      <section className="card">
        <h2>Technik</h2>
        <div className="stack">
          <button className="secondary wide" onClick={() => navigate('/test/stimmen')}>Stimmen-Test</button>
          <button className="secondary wide" onClick={() => navigate('/test/aussprache')}>Aussprache-Training (freie Sätze)</button>
          <button className="secondary wide" onClick={() => navigate('/test/technik')}>Technik-Test & Gerätedaten</button>
        </div>
      </section>

      <section className="card">
        <h2>So gibst du Feedback</h2>
        <p>
          <b>Lange auf einen Satz, eine Übung oder einen Abschnitt drücken.</b> Es öffnet sich ein Formular, in dem die markierte Stelle schon mitgeschickt wird. Auf Knöpfen und Eingabefeldern reagiert die Geste nicht, damit sie beim Tippen nicht stört. Drücke dort auf den Aufgabentext.
          Für allgemeines Feedback gibt es oben rechts den Button „Feedback“.
        </p>
      </section>
    </div>
  )
}
