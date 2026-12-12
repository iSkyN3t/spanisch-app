import { useState } from 'react'
import { flushQueue, queueLength, REPO } from '../feedback'
import { useStored } from '../store'

export default function Settings() {
  const [name, setName] = useStored('feedback.name', '')
  const [token, setToken] = useStored('feedback.token', '')
  const [msg, setMsg] = useState('')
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

  return (
    <div className="screen">
      <h1>Einstellungen</h1>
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
        <p className="note">Der Schlüssel bleibt nur auf diesem Gerät gespeichert.</p>
        <div className="row wrap">
          <button className="secondary" disabled={!token} onClick={check}>Schlüssel testen</button>
          <button className="secondary" disabled={!pending} onClick={flush}>Warteschlange senden ({pending})</button>
        </div>
        {msg && <p className="result">{msg}</p>}
      </section>
      <section className="card">
        <h2>So gibst du Feedback</h2>
        <p>
          <b>Lange auf einen Satz, eine Übung oder einen Abschnitt drücken.</b> Es öffnet sich ein Formular, in dem die markierte Stelle schon mitgeschickt wird.
          Für allgemeines Feedback gibt es oben rechts den Button „Feedback“.
        </p>
      </section>
    </div>
  )
}
