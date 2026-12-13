// Startseite: Tagesziel, fällige Wiederholungen, nächste Lektion, Statistik.
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ALL_LESSONS } from '../content'
import { db, startOfDay, today } from '../db'
import { dueCount } from '../srs'
import { navigate } from '../router'
import { ProgressBar } from '../ui'
import { useStored } from '../store'
import { nextLesson } from './Course'
import { PLACEMENT_DONE_KEY } from './Placement'

export default function Today() {
  const [goal] = useStored('goal.minutes', 90)
  const [due, setDue] = useState<number | null>(null)
  const [placementDone, setPlacementDone] = useState(() => !!localStorage.getItem(PLACEMENT_DONE_KEY))
  const lessons = useLiveQuery(() => db.lessons.toArray(), [])
  const activity = useLiveQuery(() => db.activity.toArray(), [])
  const cardCount = useLiveQuery(() => db.cards.count(), [])
  const reviewsToday = useLiveQuery(() => db.reviews.where('at').aboveOrEqual(startOfDay().getTime()).count(), [])

  useEffect(() => {
    dueCount().then(setDue)
  }, [])

  const doneIds = new Set((lessons ?? []).filter((l) => l.completedAt).map((l) => l.lessonId))
  const next = nextLesson(doneIds)
  const minutesToday = Math.round((activity?.find((a) => a.day === today())?.seconds ?? 0) / 60)
  const weekStart = startOfDay(new Date(Date.now() - 6 * 86400000))
  const minutesWeek = Math.round(
    (activity ?? []).filter((a) => new Date(a.day) >= weekStart).reduce((s, a) => s + a.seconds, 0) / 60,
  )
  const date = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="screen">
      <p className="small muted">{date}</p>
      <h1>Heute</h1>

      <section className="card">
        <h2>Lernzeit</h2>
        <p className="big-number">{minutesToday} <span className="muted">/ {goal} min</span></p>
        <ProgressBar value={minutesToday / goal} />
        <p className="small muted">Letzte 7 Tage: {Math.floor(minutesWeek / 60)} Std. {minutesWeek % 60} min</p>
      </section>

      {lessons && doneIds.size === 0 && !placementDone && (
        <section className="card" data-fb="heute.einstufung">
          <h2>Schon Vorkenntnisse?</h2>
          <p>Der Einstufungstest prüft Kapitel für Kapitel, was du schon kannst. Was sitzt, kannst du überspringen.</p>
          <div className="row">
            <button className="secondary" onClick={() => { localStorage.setItem(PLACEMENT_DONE_KEY, 'dismissed'); setPlacementDone(true) }}>Ohne Vorkenntnisse</button>
            <button className="primary" onClick={() => navigate('/einstufung')}>Test machen</button>
          </div>
        </section>
      )}

      <section className="card">
        <h2>1. Wiederholen</h2>
        {due === null ? <p>…</p> : due > 0 ? <p><b>{due}</b> Karten sind fällig. Am besten zuerst erledigen.</p> : <p>Nichts fällig.</p>}
        <button className={due ? 'primary wide' : 'secondary wide'} disabled={!due} onClick={() => navigate('/wiederholen')}>Wiederholen</button>
      </section>

      <section className="card">
        <h2>2. Neuer Stoff</h2>
        {next ? (
          <>
            <p className="small muted">Kapitel {next.chapter.number} · {next.chapter.title}</p>
            <p><b>{next.lesson.title}</b> · ca. {next.lesson.minutes} min</p>
            <p className="note">{next.lesson.goal}</p>
            <button className="primary wide" onClick={() => navigate(`/lektion/${next.lesson.id}`)}>
              {localStorage.getItem(`lesson.pos.${next.lesson.id}`) ? 'Fortsetzen' : 'Lektion starten'}
            </button>
          </>
        ) : (
          <p>Alle verfügbaren Lektionen sind abgeschlossen. Neue Kapitel folgen.</p>
        )}
      </section>

      <section className="card">
        <h2>Stand</h2>
        <table className="facts">
          <tbody>
            <tr><td>Lektionen abgeschlossen</td><td>{doneIds.size} / {ALL_LESSONS.length}</td></tr>
            <tr><td>Wörter im Wiederholsystem</td><td>{Math.round((cardCount ?? 0) / 2)}</td></tr>
            <tr><td>Wiederholungen heute</td><td>{reviewsToday ?? 0}</td></tr>
          </tbody>
        </table>
      </section>
    </div>
  )
}
