// Vokabel-Wiederholung nach FSRS. ES→DE: selbst bewerten. DE→ES: eintippen, wird automatisch bewertet.
import { useEffect, useState } from 'react'
import { VOCAB } from '../content'
import type { CardRow } from '../db'
import { dueCards, formatInterval, grade, preview, Rating, type Grade } from '../srs'
import { check, VERDICT_TEXT, type Verdict } from '../check'
import { ProgressBar, Rich, SpanishInput } from '../ui'
import { sayEs } from '../tts'
import { navigate } from '../router'
import { useStudyTimer } from '../studytime'

const SESSION = 50
const REQUEUE_MS = 20 * 60 * 1000

/** Erst verstehen (ES→DE), dann selbst sagen (DE→ES); innerhalb gemischt. */
function order(rows: CardRow[]) {
  const mix = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1])
  const valid = rows.filter((r) => VOCAB.has(r.vocabId)).slice(0, SESSION)
  return [...mix(valid.filter((r) => r.dir === 'es-de')), ...mix(valid.filter((r) => r.dir === 'de-es'))]
}

export default function Review() {
  useStudyTimer()
  const [queue, setQueue] = useState<CardRow[] | null>(null)
  const [done, setDone] = useState(0)
  const [again, setAgain] = useState(0)
  const [seq, setSeq] = useState(0)

  useEffect(() => {
    dueCards().then((rows) => setQueue(order(rows)))
  }, [])

  if (!queue) return <div className="screen"><p>Lade …</p></div>
  const total = done + queue.length
  const row = queue[0]

  if (!row) {
    return (
      <div className="screen">
        <h1>Wiederholen</h1>
        {done ? (
          <>
            <p>Runde beendet: <b>{done}</b> Karten wiederholt, davon {again} noch nicht sicher.</p>
            <div className="stack">
              <button className="primary wide" onClick={() => { setDone(0); setAgain(0); setQueue(null); dueCards().then((r) => setQueue(order(r))) }}>Weitere fällige Karten</button>
              <button className="secondary wide" onClick={() => navigate('/heute')}>Zur Übersicht</button>
            </div>
          </>
        ) : (
          <p>Gerade ist nichts fällig. Neue Wörter kommen nach jeder abgeschlossenen Lektion dazu und sind ab dem nächsten Tag fällig.</p>
        )}
      </div>
    )
  }

  const answer = async (rating: Grade) => {
    const card = await grade(row, rating)
    if (rating === Rating.Again) setAgain((a) => a + 1)
    // Kommt die Karte innerhalb von 20 Minuten wieder (Lernphase), bleibt sie in dieser Runde.
    if (card.due.getTime() - Date.now() < REQUEUE_MS) {
      const rest = queue.slice(1)
      rest.splice(Math.min(rest.length, 4 + Math.floor(Math.random() * 4)), 0, { ...row, card, due: card.due.getTime() })
      setQueue(rest)
      setSeq((n) => n + 1)
      return
    }
    setDone((d) => d + 1)
    setQueue(queue.slice(1))
    setSeq((n) => n + 1)
  }

  return (
    <div className="screen">
      <p className="small muted">Wiederholen · {done}/{total}</p>
      <ProgressBar value={total ? done / total : 0} />
      {row.dir === 'es-de' ? <EsDe key={seq} row={row} onRate={answer} /> : <DeEs key={seq} row={row} onRate={answer} />}
    </div>
  )
}

function RateButtons({ row, onRate, suggested }: { row: CardRow; onRate: (g: Grade) => void; suggested?: Grade }) {
  const p = preview(row)
  const btn = (g: Grade, label: string) => (
    <button className={`rate ${suggested === g ? 'suggested' : ''}`} onClick={() => onRate(g)}>
      <b>{label}</b>
      <span>{formatInterval(p[g])}</span>
    </button>
  )
  return (
    <div className="rates">
      {btn(Rating.Again, 'Nochmal')}
      {btn(Rating.Hard, 'Schwer')}
      {btn(Rating.Good, 'Gut')}
      {btn(Rating.Easy, 'Leicht')}
    </div>
  )
}

function EsDe({ row, onRate }: { row: CardRow; onRate: (g: Grade) => void }) {
  const v = VOCAB.get(row.vocabId)!
  const [shown, setShown] = useState(false)
  useEffect(() => {
    sayEs(v.es.replace(/ \/ /g, ', '))
  }, [v])
  return (
    <div className="flash" data-fb={v.id}>
      <p className="small muted">Was bedeutet …?</p>
      <p className="es huge" onClick={() => sayEs(v.es.replace(/ \/ /g, ', '))}>{v.es}</p>
      {shown ? (
        <>
          <p className="de big">{v.de}</p>
          {v.note && <p className="note"><Rich text={v.note} /></p>}
          <p className="example" onClick={() => sayEs(v.example.es)}>
            <span className="es">{v.example.es}</span>
            <span className="de">{v.example.de}</span>
          </p>
          <RateButtons row={row} onRate={onRate} />
        </>
      ) : (
        <button className="primary wide" onClick={() => setShown(true)}>Antwort zeigen</button>
      )}
    </div>
  )
}

function DeEs({ row, onRate }: { row: CardRow; onRate: (g: Grade) => void }) {
  const v = VOCAB.get(row.vocabId)!
  const [value, setValue] = useState('')
  const [res, setRes] = useState<{ verdict: Verdict; expected: string } | null>(null)
  const answers = [v.es, ...(v.alt ?? [])]
  const submit = () => {
    if (res) return
    const r = check(value, answers, { requireArticle: true })
    setRes(r)
    sayEs(v.es.replace(/ \/ /g, ', '))
  }
  const suggested: Grade | undefined = !res ? undefined : res.verdict === 'correct' ? Rating.Good : res.verdict === 'wrong' ? Rating.Again : Rating.Hard
  return (
    <div className="flash" data-fb={v.id}>
      <p className="small muted">Wie sagt man auf Spanisch …?</p>
      <p className="de huge">{v.de}</p>
      <SpanishInput value={value} onChange={setValue} onEnter={submit} disabled={!!res} />
      {!res ? (
        <div className="row">
          <button className="secondary" onClick={() => { setRes({ verdict: 'wrong', expected: v.es }); sayEs(v.es) }}>Weiß ich nicht</button>
          <button className="primary" disabled={!value.trim()} onClick={submit}>Prüfen</button>
        </div>
      ) : (
        <>
          <div className={`feedback ${res.verdict === 'wrong' ? 'bad' : 'good'}`}>
            <p><b>{VERDICT_TEXT[res.verdict]}</b></p>
            <p className="es big">{v.es}</p>
            {v.note && <p className="note"><Rich text={v.note} /></p>}
            <p className="example"><span className="es">{v.example.es}</span><span className="de">{v.example.de}</span></p>
          </div>
          <p className="small muted">Vorschlag markiert – du kannst die Bewertung anpassen.</p>
          <RateButtons row={row} onRate={onRate} suggested={suggested} />
        </>
      )}
    </div>
  )
}
