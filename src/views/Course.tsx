// Kursübersicht: Niveau → Kapitel → Lektionen, mit Status und Freischaltung.
import { useLiveQuery } from 'dexie-react-hooks'
import { ALL_LESSONS, CHAPTERS } from '../content'
import { db } from '../db'
import { navigate } from '../router'
import { readStored } from '../store'
import { ProgressBar } from '../ui'

export function nextLesson(doneIds: Set<string>) {
  return ALL_LESSONS.find((x) => !doneIds.has(x.lesson.id))
}

export function isUnlocked(lessonId: string, doneIds: Set<string>) {
  if (readStored('course.unlockAll', false)) return true
  const i = ALL_LESSONS.findIndex((x) => x.lesson.id === lessonId)
  return i <= 0 || doneIds.has(ALL_LESSONS[i - 1].lesson.id)
}

export default function Course() {
  const lessons = useLiveQuery(() => db.lessons.toArray(), [])
  const rows = new Map((lessons ?? []).map((l) => [l.lessonId, l]))
  const doneIds = new Set((lessons ?? []).filter((l) => l.completedAt).map((l) => l.lessonId))
  const next = nextLesson(doneIds)

  return (
    <div className="screen">
      <h1>Kurs</h1>
      <p className="note">Niveau A1 – Grundlagen. Kapitel 6–12 folgen schrittweise.</p>
      {CHAPTERS.map((ch) => {
        const done = ch.lessons.filter((l) => doneIds.has(l.id)).length
        return (
          <section key={ch.id} className="card chapter" data-fb={ch.id}>
            <p className="small muted">{ch.level} · Kapitel {ch.number}</p>
            <h2>{ch.title}</h2>
            <p className="note">{ch.titleDe}</p>
            <ProgressBar value={done / ch.lessons.length} />
            <ul className="lesson-list">
              {ch.lessons.map((l) => {
                const row = rows.get(l.id)
                const unlocked = isUnlocked(l.id, doneIds)
                const status = doneIds.has(l.id) ? '✓' : next?.lesson.id === l.id ? '→' : unlocked ? '·' : '🔒'
                return (
                  <li key={l.id}>
                    <button className="lesson-row" disabled={!unlocked} onClick={() => navigate(`/lektion/${l.id}`)}>
                      <span className="status">{status}</span>
                      <span className="lt">
                        <b>{l.kind === 'chapter-test' ? 'Kapiteltest' : l.title}</b>
                        <span className="small muted">
                          ca. {l.minutes} min{row?.completedAt ? ` · ${Math.round(row.bestScore * 100)} %` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
