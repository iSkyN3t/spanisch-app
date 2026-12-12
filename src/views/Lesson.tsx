// Lektionsablauf: Schritt für Schritt durch Einführung, Wortschatz, Grammatik, Dialog, Übungen und Test.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Chapter, Exercise, Lesson, Step, VocabItem } from '../content/types'
import { ALL_LESSONS, findLesson } from '../content'
import { db } from '../db'
import { addLessonCards } from '../srs'
import { ExerciseView, type ExResult } from '../exercise'
import { Blocks, Play, ProgressBar, Rich } from '../ui'
import { sayEs, stopSpeaking } from '../tts'
import { navigate } from '../router'
import { useStudyTimer } from '../studytime'
import { log } from '../log'

const STEP_LABEL: Record<Step['type'], string> = {
  intro: 'Einführung',
  vocab: 'Wortschatz',
  grammar: 'Grammatik',
  pronunciation: 'Aussprache',
  dialog: 'Dialog',
  practice: 'Übungen',
  test: 'Test',
}

export default function LessonView({ id }: { id: string }) {
  const found = findLesson(id)
  useStudyTimer()
  if (!found) return <div className="screen"><p>Lektion nicht gefunden.</p><button className="secondary" onClick={() => navigate('/kurs')}>Zum Kurs</button></div>
  return <LessonPlayer key={id} chapter={found.chapter} lesson={found.lesson} />
}

function LessonPlayer({ chapter, lesson }: { chapter: Chapter; lesson: Lesson }) {
  const posKey = `lesson.pos.${lesson.id}`
  const [step, setStep] = useState(() => Math.min(Number(localStorage.getItem(posKey) ?? 0), lesson.steps.length - 1))
  const [stepProgress, setStepProgress] = useState(0)
  const [finished, setFinished] = useState<{ score: number; passed: boolean; wrong: WrongItem[]; newCards: number } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    localStorage.setItem(posKey, String(step))
    setStepProgress(0)
    window.scrollTo(0, 0)
    stopSpeaking()
  }, [step, posKey])

  const current = lesson.steps[step]
  const next = () => setStep((s) => Math.min(s + 1, lesson.steps.length - 1))
  const fbBase = `${lesson.id}.s${step + 1}`

  const finishTest = async (score: number, wrong: WrongItem[], passPercent: number) => {
    const passed = score * 100 >= passPercent
    log('test-ende', { lesson: lesson.id, score: Math.round(score * 100), passed })
    let newCards = 0
    const prev = await db.lessons.get(lesson.id)
    await db.lessons.put({
      lessonId: lesson.id,
      bestScore: Math.max(prev?.bestScore ?? 0, passed ? score : 0),
      lastScore: score,
      attempts: (prev?.attempts ?? 0) + 1,
      completedAt: passed ? Date.now() : (prev?.completedAt ?? 0),
    })
    if (passed) {
      const vocabIds = lesson.steps.flatMap((s) => (s.type === 'vocab' ? s.items.map((v) => v.id) : []))
      newCards = await addLessonCards(lesson.id, vocabIds)
      localStorage.removeItem(posKey)
    }
    setFinished({ score, passed, wrong, newCards })
  }

  if (finished) return <Finished lesson={lesson} result={finished} onRetryTest={() => { setFinished(null); setAttempt((a) => a + 1) }} onBackToPractice={() => {
    setFinished(null)
    const p = lesson.steps.findIndex((s) => s.type === 'practice')
    setStep(p >= 0 ? p : 0)
  }} />

  const overall = (step + stepProgress) / lesson.steps.length

  return (
    <div className="lesson">
      <div className="lesson-head">
        <button className="link" onClick={() => { stopSpeaking(); navigate('/kurs') }}>✕</button>
        <div className="lesson-title">
          <span className="small">Kapitel {chapter.number} · {STEP_LABEL[current.type]} ({step + 1}/{lesson.steps.length})</span>
          <span>{lesson.title}</span>
        </div>
        <button className="link" disabled={step === 0} onClick={() => setStep(step - 1)}>‹</button>
      </div>
      <ProgressBar value={overall} />
      <div className="screen">
        <StepView key={`${step}-${attempt}`} step={current} lesson={lesson} fbBase={fbBase} onNext={next} onProgress={setStepProgress} onTestDone={finishTest} />
      </div>
    </div>
  )
}

type WrongItem = { ex: Exercise; given: string; expected: string }

function StepView({ step, lesson, fbBase, onNext, onProgress, onTestDone }: {
  step: Step
  lesson: Lesson
  fbBase: string
  onNext: () => void
  onProgress: (p: number) => void
  onTestDone: (score: number, wrong: WrongItem[], passPercent: number) => void
}) {
  switch (step.type) {
    case 'intro':
    case 'grammar':
    case 'pronunciation':
      return (
        <>
          <h1 data-fb={fbBase}>{step.title}</h1>
          {step.type === 'intro' && <p className="goal" data-fb={`${fbBase}.ziel`}><b>Ziel:</b> {lesson.goal}</p>}
          <Blocks blocks={step.blocks} fbPrefix={fbBase} />
          <button className="primary wide" onClick={onNext}>Weiter</button>
        </>
      )
    case 'vocab':
      return <VocabStep title={step.title} items={step.items} onNext={onNext} />
    case 'dialog':
      return <DialogStep step={step} fbBase={fbBase} onNext={onNext} />
    case 'practice':
      return <PracticeRunner exercises={step.exercises} title={step.title} fbBase={fbBase} onProgress={onProgress} onDone={onNext} />
    case 'test':
      return <TestRunner exercises={step.exercises} title={step.title} fbBase={fbBase} onProgress={onProgress} onDone={(s, w) => onTestDone(s, w, step.passPercent ?? 80)} />
  }
}

function VocabStep({ title, items, onNext }: { title: string; items: VocabItem[]; onNext: () => void }) {
  const [hideDe, setHideDe] = useState(false)
  return (
    <>
      <h1>{title}</h1>
      <p className="note">Antippen zum Anhören. Lies jedes Wort laut mit. Ab morgen kommen die Wörter in deine Wiederholungen.</p>
      <label className="check">
        <input type="checkbox" checked={hideDe} onChange={(e) => setHideDe(e.target.checked)} /> Deutsch verdecken (selbst testen)
      </label>
      <div className="vocab-list">
        {items.map((v) => (
          <VocabCard key={v.id} v={v} hideDe={hideDe} />
        ))}
      </div>
      <button className="primary wide" onClick={onNext}>Weiter</button>
    </>
  )
}

function VocabCard({ v, hideDe }: { v: VocabItem; hideDe: boolean }) {
  const [reveal, setReveal] = useState(false)
  const showDe = !hideDe || reveal
  return (
    <div className="vocab" data-fb={v.id} onClick={() => { sayEs(v.es.replace(/ \/ /g, ', ')); setReveal(true) }}>
      <div className="vocab-main">
        <span className="es big">{v.es}</span>
        <span className={showDe ? 'de' : 'de hidden'}>{showDe ? v.de : '…'}</span>
      </div>
      {v.note && showDe && <p className="note"><Rich text={v.note} /></p>}
      <p className="example" onClick={(e) => { e.stopPropagation(); sayEs(v.example.es) }}>
        <span className="es">{v.example.es}</span>
        {showDe && <span className="de">{v.example.de}</span>}
      </p>
    </div>
  )
}

function DialogStep({ step, fbBase, onNext }: { step: Extract<Step, { type: 'dialog' }>; fbBase: string; onNext: () => void }) {
  const [showDe, setShowDe] = useState(false)
  const [playing, setPlaying] = useState<number | null>(null)
  const cancelled = useRef(false)
  const playAll = async () => {
    cancelled.current = false
    for (let i = 0; i < step.lines.length; i++) {
      if (cancelled.current) break
      setPlaying(i)
      await sayEs(step.lines[i].es, step.lines[i].voice, { interrupt: i === 0 })
      await new Promise((r) => setTimeout(r, 300))
    }
    setPlaying(null)
  }
  return (
    <>
      <h1>{step.title}</h1>
      {step.context && <p className="note"><Rich text={step.context} /></p>}
      <div className="row left">
        <button className="primary" onClick={playAll} disabled={playing !== null}>▶︎ Ganzen Dialog anhören</button>
        <button className="secondary" onClick={() => { cancelled.current = true; stopSpeaking(); setPlaying(null) }}>Stopp</button>
      </div>
      <label className="check">
        <input type="checkbox" checked={showDe} onChange={(e) => setShowDe(e.target.checked)} /> Übersetzung anzeigen
      </label>
      <div className="dialog">
        {step.lines.map((l, i) => (
          <div key={i} className={`dline v${l.voice} ${playing === i ? 'playing' : ''}`} data-fb={`${fbBase}.z${i + 1}`} onClick={() => sayEs(l.es, l.voice)}>
            <span className="speaker">{l.speaker}</span>
            <span className="es">{l.es}</span>
            {showDe && <span className="de">{l.de}</span>}
          </div>
        ))}
      </div>
      <p className="note">Tipp: Erst nur hören, dann mitlesen, dann jede Zeile laut nachsprechen.</p>
      <button className="primary wide" onClick={onNext}>Weiter</button>
    </>
  )
}

function PracticeRunner({ exercises, title, fbBase, onProgress, onDone }: {
  exercises: Exercise[]
  title: string
  fbBase: string
  onProgress: (p: number) => void
  onDone: () => void
}) {
  // Falsch beantwortete Übungen kommen 3 Positionen später noch einmal (max. 2 Wiederholungen).
  const [queue, setQueue] = useState(() => exercises.map((_, i) => ({ i, tries: 0 })))
  const [solved, setSolved] = useState(0)
  const [seq, setSeq] = useState(0)
  const item = queue[0]

  useEffect(() => onProgress(solved / exercises.length), [solved, exercises.length, onProgress])

  if (!item) {
    return (
      <>
        <h1>{title}</h1>
        <p>Alle Übungen erledigt. Als Nächstes kommt der Abschlusstest der Lektion.</p>
        <button className="primary wide" onClick={onDone}>Weiter</button>
      </>
    )
  }

  const handle = (r: ExResult) => {
    const rest = queue.slice(1)
    if (r.correct === false && item.tries < 2) {
      rest.splice(Math.min(3, rest.length), 0, { i: item.i, tries: item.tries + 1 })
    } else {
      setSolved((s) => s + 1)
    }
    setQueue(rest)
    setSeq((s) => s + 1)
  }

  const ex = exercises[item.i]
  return (
    <>
      <p className="small muted">{title} · {solved}/{exercises.length}{item.tries ? ' · Wiederholung' : ''}</p>
      <ExerciseView key={seq} ex={ex} fb={`${fbBase}.${ex.id}`} onNext={handle} />
      <button className="link skip" onClick={onDone}>Übungen überspringen</button>
    </>
  )
}

function TestRunner({ exercises, title, fbBase, onProgress, onDone }: {
  exercises: Exercise[]
  title: string
  fbBase: string
  onProgress: (p: number) => void
  onDone: (score: number, wrong: WrongItem[]) => void
}) {
  const [started, setStarted] = useState(false)
  const [idx, setIdx] = useState(0)
  const [results, setResults] = useState<ExResult[]>([])
  useEffect(() => onProgress(idx / exercises.length), [idx, exercises.length, onProgress])

  if (!started) {
    return (
      <>
        <h1>{title}</h1>
        <p>{exercises.length} Aufgaben. Bestanden ab 80 % richtigen Antworten. Danach wandert der Wortschatz in deine Wiederholungen.</p>
        <button className="primary wide" onClick={() => setStarted(true)}>Test starten</button>
      </>
    )
  }

  const handle = (r: ExResult) => {
    const all = [...results, r]
    setResults(all)
    if (idx + 1 < exercises.length) return setIdx(idx + 1)
    const graded = all.filter((x) => x.correct !== null)
    const score = graded.length ? graded.filter((x) => x.correct).length / graded.length : 1
    const wrong = all.flatMap((x, i) => (x.correct === false ? [{ ex: exercises[i], given: x.given, expected: x.expected }] : []))
    onDone(score, wrong)
  }

  const ex = exercises[idx]
  return (
    <>
      <p className="small muted">{title} · Aufgabe {idx + 1} von {exercises.length}</p>
      <ExerciseView key={idx} ex={ex} fb={`${fbBase}.${ex.id}`} onNext={handle} />
    </>
  )
}

function Finished({ lesson, result, onRetryTest, onBackToPractice }: {
  lesson: Lesson
  result: { score: number; passed: boolean; wrong: WrongItem[]; newCards: number }
  onRetryTest: () => void
  onBackToPractice: () => void
}) {
  const nextLesson = useMemo(() => {
    const i = ALL_LESSONS.findIndex((x) => x.lesson.id === lesson.id)
    return ALL_LESSONS[i + 1]?.lesson
  }, [lesson])
  const pct = Math.round(result.score * 100)
  return (
    <div className="screen">
      <h1>{result.passed ? 'Bestanden' : 'Noch nicht bestanden'}</h1>
      <p className="score">{pct} %</p>
      {result.passed ? (
        <p>
          „{lesson.title}“ ist abgeschlossen.
          {result.newCards > 0 && <> {result.newCards / 2} Wörter sind jetzt in deinen Wiederholungen (ab morgen fällig).</>}
        </p>
      ) : (
        <p>Zum Bestehen brauchst du 80 %. Schau dir die Fehler an, wiederhole bei Bedarf die Übungen und versuch es noch einmal.</p>
      )}
      {result.wrong.length > 0 && (
        <section className="card">
          <h2>Fehler</h2>
          {result.wrong.map((w, i) => (
            <div key={i} className="wrong-item">
              <p className="small muted">{'prompt' in w.ex ? w.ex.prompt : 'de' in w.ex ? w.ex.de : ''}</p>
              {w.given && <p>Deine Antwort: <span className="bad-text">{w.given}</span></p>}
              {w.expected && <p>Richtig: <span className="es">{w.expected}</span> <Play text={w.expected} /></p>}
            </div>
          ))}
        </section>
      )}
      <div className="stack">
        {result.passed && nextLesson && <button className="primary wide" onClick={() => navigate(`/lektion/${nextLesson.id}`)}>Nächste Lektion: {nextLesson.title}</button>}
        {!result.passed && <button className="primary wide" onClick={onRetryTest}>Test wiederholen</button>}
        {!result.passed && <button className="secondary wide" onClick={onBackToPractice}>Zurück zu den Übungen</button>}
        <button className="secondary wide" onClick={() => navigate('/heute')}>Zur Übersicht</button>
      </div>
    </div>
  )
}
