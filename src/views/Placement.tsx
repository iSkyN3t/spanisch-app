// Einstufungstest: prüft Kapitel für Kapitel mit Aufgaben aus den Kapiteltests.
// Adaptiv: Sobald ein Kapitel deutlich nicht sitzt, endet der Test. Am Ende wählt man, welche Kapitel als erledigt gelten.
import { useState } from 'react'
import { CHAPTERS } from '../content'
import type { Chapter, Exercise } from '../content/types'
import { db } from '../db'
import { ExerciseView, type ExResult } from '../exercise'
import { log } from '../log'
import { navigate } from '../router'
import { addPlacementCards } from '../srs'
import { ProgressBar } from '../ui'
import { useStudyTimer } from '../studytime'

const PER_CHAPTER = 6
/** ab hier gilt ein Kapitel als beherrscht */
const MASTERED = 0.8
/** darunter endet der Test */
const STOP_BELOW = 0.5
const STATE_KEY = 'placement.state'
export const PLACEMENT_DONE_KEY = 'placement.done'

type Item = { chapterId: string; ex: Exercise }
type State = {
  items: Item[]
  pos: number
  /** pro Kapitel: [richtig, bewertet] */
  scores: Record<string, [number, number]>
  ended: boolean
}

const testChapters = () => CHAPTERS.filter((c) => c.lessons.some((l) => l.kind === 'chapter-test'))

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Aufgaben eines Kapitels: aus dem Kapiteltest, ohne Sprechen, möglichst gemischte Typen. */
function pickItems(ch: Chapter): Item[] {
  const pool = ch.lessons
    .filter((l) => l.kind === 'chapter-test')
    .flatMap((l) => l.steps.flatMap((s) => (s.type === 'test' ? s.exercises : [])))
    .filter((e) => e.type !== 'speak')
  const byType = new Map<string, Exercise[]>()
  for (const e of shuffle(pool)) byType.set(e.type, [...(byType.get(e.type) ?? []), e])
  const picked: Exercise[] = []
  while (picked.length < PER_CHAPTER && [...byType.values()].some((v) => v.length)) {
    for (const list of byType.values()) {
      const e = list.shift()
      if (e && picked.length < PER_CHAPTER) picked.push(e)
    }
  }
  // Erkennen vor Produzieren, wie im Unterricht
  const rank: Record<string, number> = { match: 0, choice: 1, listen: 2, cloze: 3, order: 4, translate: 5 }
  return picked.sort((a, b) => rank[a.type] - rank[b.type]).map((ex) => ({ chapterId: ch.id, ex }))
}

function loadState(): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null') as State | null
    return s && Array.isArray(s.items) ? s : null
  } catch {
    return null
  }
}

function newState(): State {
  const first = testChapters()[0]
  return { items: first ? pickItems(first) : [], pos: 0, scores: {}, ended: false }
}

export default function Placement() {
  useStudyTimer()
  const [state, setStateRaw] = useState<State | null>(loadState)
  const setState = (s: State | null) => {
    if (s) localStorage.setItem(STATE_KEY, JSON.stringify(s))
    else localStorage.removeItem(STATE_KEY)
    setStateRaw(s)
  }

  if (!state) return <Intro onStart={() => { log('einstufung-start'); setState(newState()) }} />
  if (state.ended || state.pos >= state.items.length) return <Result state={state} onRestart={() => setState(null)} />

  const item = state.items[state.pos]
  const chapters = testChapters()
  const chIndex = chapters.findIndex((c) => c.id === item.chapterId)
  const chapter = chapters[chIndex]
  const inChapter = state.items.filter((i) => i.chapterId === item.chapterId)
  const posInChapter = inChapter.indexOf(item)

  const answer = (r: ExResult) => {
    const scores = { ...state.scores }
    const [ok, n] = scores[item.chapterId] ?? [0, 0]
    if (r.correct !== null) scores[item.chapterId] = [ok + (r.correct ? 1 : 0), n + 1]
    else scores[item.chapterId] = [ok, n]
    const pos = state.pos + 1
    let items = state.items
    let ended = false
    const chapterFinished = posInChapter === inChapter.length - 1
    if (chapterFinished) {
      const [c, t] = scores[item.chapterId]
      const share = t ? c / t : 0
      log('einstufung-kapitel', { chapter: item.chapterId, ok: c, of: t })
      const nextCh = chapters[chIndex + 1]
      if (share < STOP_BELOW || !nextCh) ended = true
      else items = [...items, ...pickItems(nextCh)]
    }
    setState({ items, pos, scores, ended })
  }

  const progress = (chIndex + posInChapter / inChapter.length) / chapters.length

  return (
    <div className="lesson">
      <div className="lesson-head">
        <button className="link" onClick={() => navigate('/heute')}>✕</button>
        <div className="lesson-title">
          <span className="small">Einstufungstest · Aufgabe {posInChapter + 1}/{inChapter.length}</span>
          <span>Kapitel {chapter.number}: {chapter.title}</span>
        </div>
        <button className="link small" onClick={() => confirm('Test jetzt beenden und auswerten?') && setState({ ...state, ended: true })}>Ende</button>
      </div>
      <ProgressBar value={progress} />
      <div className="screen">
        <ExerciseView key={state.pos} ex={item.ex} fb={`einstufung.${item.chapterId}.${item.ex.id}`} onNext={answer} />
      </div>
    </div>
  )
}

function Intro({ onStart }: { onStart: () => void }) {
  const n = testChapters().length
  return (
    <div className="screen">
      <button className="link" onClick={() => navigate('/heute')}>‹ Zurück</button>
      <h1>Einstufungstest</h1>
      <p>
        Der Test prüft Kapitel für Kapitel, was du schon kannst. Pro Kapitel kommen {PER_CHAPTER} Aufgaben aus dem
        Kapiteltest. Sitzt ein Kapitel deutlich nicht (unter {STOP_BELOW * 100} %), endet der Test automatisch.
      </p>
      <p>
        Am Ende siehst du das Ergebnis pro Kapitel und entscheidest selbst, welche Kapitel du überspringst. Ab{' '}
        {MASTERED * 100} % ist ein Kapitel vorausgewählt. Die Wörter übersprungener Kapitel kommen trotzdem in die
        Wiederholung, verteilt auf die nächsten zwei Wochen. So merkst du schnell, wo noch Lücken sind.
      </p>
      <p className="note">
        Dauer: je nach Vorwissen 5–{Math.max(10, n * 4)} Minuten. Rate nicht. Wenn du etwas nicht weißt, tippe auf
        „Weiß ich nicht“. Nur so passt das Ergebnis. Du kannst jederzeit mit „Ende“ abbrechen und auswerten.
      </p>
      <button className="primary wide" onClick={onStart}>Test starten</button>
    </div>
  )
}

function Result({ state, onRestart }: { state: State; onRestart: () => void }) {
  const chapters = testChapters().filter((c) => state.scores[c.id]?.[1])
  const share = (id: string) => {
    const [ok, n] = state.scores[id] ?? [0, 0]
    return n ? ok / n : 0
  }
  // Vorauswahl: alle Kapitel ab 80 %, aber nur ohne Lücke von vorn (danach entscheidet man selbst)
  const [selected, setSelected] = useState<Set<string>>(() => {
    const s = new Set<string>()
    for (const c of chapters) {
      if (share(c.id) >= MASTERED) s.add(c.id)
      else break
    }
    return s
  })
  const [applied, setApplied] = useState<{ lessons: number; cards: number } | null>(null)

  const apply = async () => {
    let lessons = 0
    let cards = 0
    for (const ch of chapters.filter((c) => selected.has(c.id))) {
      const score = share(ch.id)
      for (const l of ch.lessons) {
        const prev = await db.lessons.get(l.id)
        if (prev?.completedAt) continue
        await db.lessons.put({ lessonId: l.id, bestScore: score, lastScore: score, attempts: prev?.attempts ?? 0, completedAt: Date.now() })
        localStorage.removeItem(`lesson.pos.${l.id}`)
        lessons++
        const vocabIds = l.steps.flatMap((s) => (s.type === 'vocab' ? s.items.map((v) => v.id) : []))
        cards += await addPlacementCards(l.id, vocabIds)
      }
    }
    localStorage.setItem(PLACEMENT_DONE_KEY, String(Date.now()))
    localStorage.removeItem(STATE_KEY)
    log('einstufung-ende', { chapters: [...selected], lessons, cards })
    setApplied({ lessons, cards })
  }

  if (applied)
    return (
      <div className="screen">
        <h1>Übernommen</h1>
        <p>
          {applied.lessons} Lektionen sind als erledigt markiert. {Math.round(applied.cards / 2)} Wörter sind in der
          Wiederholung und werden über die nächsten 14 Tage verteilt abgefragt.
        </p>
        <button className="primary wide" onClick={() => navigate('/heute')}>Zur Startseite</button>
        <button className="secondary wide" onClick={() => navigate('/kurs')}>Zum Kurs</button>
      </div>
    )

  const toggle = (id: string) => {
    const s = new Set(selected)
    if (s.has(id)) s.delete(id)
    else s.add(id)
    setSelected(s)
  }

  return (
    <div className="screen">
      <h1>Ergebnis</h1>
      {!chapters.length ? (
        <p>Es wurde noch keine Aufgabe beantwortet.</p>
      ) : (
        <>
          <p className="note">
            Vorausgewählt sind die Kapitel ab {MASTERED * 100} %. Zwischen {STOP_BELOW * 100} und {MASTERED * 100} % lohnt
            es sich meist, das Kapitel zügig durchzuarbeiten: Der Wortschatz sitzt oft schon, die Grammatik noch nicht.
          </p>
          <div className="card">
            {chapters.map((c) => {
              const [ok, n] = state.scores[c.id]
              const p = share(c.id)
              return (
                <label key={c.id} className="check placement-row" data-fb={`einstufung.${c.id}`}>
                  <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                  <span>
                    <b>Kapitel {c.number}: {c.title}</b>
                    <span className="small muted"> · {ok}/{n} · {Math.round(p * 100)} % · {p >= MASTERED ? 'sitzt' : p >= STOP_BELOW ? 'teilweise' : 'noch nicht'}</span>
                  </span>
                </label>
              )
            })}
          </div>
          {testChapters().length > chapters.length && (
            <p className="note">Weitere Kapitel wurden nicht mehr geprüft. Dort geht es regulär weiter.</p>
          )}
          <button className="primary wide" disabled={!selected.size} onClick={apply}>
            {selected.size ? `${selected.size} ${selected.size === 1 ? 'Kapitel' : 'Kapitel'} überspringen` : 'Nichts ausgewählt'}
          </button>
        </>
      )}
      <button className="secondary wide" onClick={() => { localStorage.setItem(PLACEMENT_DONE_KEY, String(Date.now())); onRestart(); navigate('/heute') }}>
        Nichts überspringen, regulär beginnen
      </button>
      <button className="link" onClick={onRestart}>Test neu starten</button>
    </div>
  )
}
