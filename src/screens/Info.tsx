import { useEffect, useState } from 'react'
import { useFeedback } from '../feedback'
import { useStored } from '../store'
import { recognitionAvailable } from './Speak'

const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches

const CHECKS = [
  { id: 'install', q: 'App lässt sich zum Home-Bildschirm hinzufügen und öffnet ohne Safari-Leiste' },
  { id: 'offline', q: 'App öffnet im Flugmodus (nach einmaligem Öffnen mit Internet)' },
  { id: 'voices', q: 'Spanische Stimme (Spanien) ist gut verständlich' },
  { id: 'dialog', q: 'Dialog mit zwei Stimmen klingt vernünftig' },
  { id: 'slow', q: 'Langsames Tempo ist hilfreich' },
  { id: 'recog', q: 'Spracherkennung funktioniert in der installierten App' },
  { id: 'record', q: 'Aufnehmen & Vergleichen funktioniert' },
  { id: 'longpress', q: 'Langes Drücken öffnet das Feedback-Formular' },
] as const

type Answer = 'ja' | 'nein' | 'teils' | ''

export default function Info() {
  const [answers, setAnswers] = useStored<Record<string, Answer>>('phase1.checks', {})
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const feedback = useFeedback()

  useEffect(() => {
    navigator.storage?.persist?.().then(setPersisted).catch(() => setPersisted(null))
  }, [])

  const facts: [string, string][] = [
    ['Version', __BUILD__],
    ['Als App installiert', isStandalone() ? 'ja' : 'nein (läuft im Browser)'],
    ['Sprachausgabe', 'speechSynthesis' in window ? 'verfügbar' : 'fehlt'],
    ['Spracherkennung', recognitionAvailable() ? 'verfügbar' : 'fehlt'],
    ['Aufnahme', 'MediaRecorder' in window ? 'verfügbar' : 'fehlt'],
    ['Daten dauerhaft gespeichert', persisted === null ? 'unbekannt' : persisted ? 'ja' : 'nein'],
    ['Internet', navigator.onLine ? 'online' : 'offline'],
  ]

  const summary = () =>
    [
      'Ergebnis Technik-Test Phase 1:',
      ...CHECKS.map((c) => `- ${c.q}: ${answers[c.id] || 'nicht beantwortet'}`),
      '',
      ...facts.map(([k, v]) => `- ${k}: ${v}`),
    ].join('\n')

  return (
    <div className="screen">
      <h1>Technik-Test</h1>
      {!isStandalone() && (
        <p className="note">
          <b>Installieren:</b> In Safari unten auf <b>Teilen</b> (□↑) → <b>Zum Home-Bildschirm</b> → Hinzufügen. Danach die App über das neue Icon öffnen und hier weitermachen.
        </p>
      )}
      <section className="card">
        <h2>Gerät</h2>
        <table className="facts">
          <tbody>
            {facts.map(([k, v]) => (
              <tr key={k}><td>{k}</td><td>{v}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2>Checkliste</h2>
        {CHECKS.map((c) => (
          <div key={c.id} className="check-item" data-fb={`test.${c.id}`}>
            <p>{c.q}</p>
            <div className="chips">
              {(['ja', 'teils', 'nein'] as const).map((a) => (
                <button key={a} className={answers[c.id] === a ? `chip active ${a}` : 'chip'} onClick={() => setAnswers({ ...answers, [c.id]: a })}>
                  {a}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button className="primary" onClick={() => feedback({ screen: 'Technik-Test', elementId: 'test.ergebnis', elementText: summary() })}>
          Ergebnis als Feedback senden
        </button>
      </section>
    </div>
  )
}
