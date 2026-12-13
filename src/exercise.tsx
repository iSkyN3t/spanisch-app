// Darstellung und Auswertung aller Übungstypen.
import { useEffect, useMemo, useState } from 'react'
import type { Exercise } from './content/types'
import { check, passes, VERDICT_TEXT, type Verdict } from './check'
import { Play, Rich, SpanishInput } from './ui'
import { sayEs } from './tts'
import { matchWords, recognitionAvailable, useRecognition } from './recognition'

/** correct = null: nicht bewertet (z. B. Sprechen übersprungen) */
export type ExResult = { correct: boolean | null; given: string; expected: string }

const DEFAULT_INSTRUCTION: Record<Exercise['type'], string> = {
  choice: 'Wähle die richtige Antwort.',
  translate: 'Übersetze ins Spanische.',
  cloze: 'Ergänze die Lücke.',
  order: 'Bilde den Satz.',
  listen: 'Hör zu und schreib, was du hörst.',
  speak: 'Hör zu und sprich den Satz nach.',
  match: 'Ordne die Paare zu.',
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

type Props = { ex: Exercise; fb: string; onNext: (r: ExResult) => void }

export function ExerciseView({ ex, fb, onNext }: Props) {
  const [result, setResult] = useState<(ExResult & { verdict?: Verdict; note?: string }) | null>(null)
  const done = (r: ExResult & { verdict?: Verdict; note?: string }) => setResult(r)

  return (
    <div className="exercise" data-fb={fb}>
      <p className="instruction">{ex.instruction ?? DEFAULT_INSTRUCTION[ex.type]}</p>
      <Body key={ex.id + fb} ex={ex} locked={!!result} onDone={done} />
      {result && (
        <div className={`feedback ${result.correct === false ? 'bad' : 'good'}`}>
          <p>
            <b>
              {result.correct === null
                ? 'Übersprungen.'
                : result.verdict
                  ? VERDICT_TEXT[result.verdict]
                  : result.correct
                    ? 'Richtig.'
                    : 'Leider falsch.'}
            </b>
            {result.note && <> {result.note}</>}
          </p>
          {(result.correct === false || (result.verdict && result.verdict !== 'correct')) && result.expected && (
            <p>
              Richtig: <span className="es">{result.expected}</span>
            </p>
          )}
          {ex.explain && <p className="note"><Rich text={ex.explain} /></p>}
          <button className="primary wide" autoFocus onClick={() => onNext(result)}>Weiter</button>
        </div>
      )}
    </div>
  )
}

type BodyProps = { ex: Exercise; locked: boolean; onDone: (r: ExResult & { verdict?: Verdict; note?: string }) => void }

function Body({ ex, locked, onDone }: BodyProps) {
  switch (ex.type) {
    case 'choice':
      return <Choice ex={ex} locked={locked} onDone={onDone} />
    case 'translate':
      return (
        <Typed
          prompt={<p className="prompt"><Rich text={ex.prompt} /></p>}
          answers={ex.answers}
          hint={ex.hint}
          locked={locked}
          onDone={onDone}
        />
      )
    case 'cloze': {
      const [a, b] = ex.text.split('___')
      return (
        <Typed
          prompt={
            <>
              <p className="prompt es">
                {a}<span className="gap">____</span>{b} {ex.hint && <span className="hint">{ex.hint}</span>}
              </p>
              <p className="note">{ex.de}</p>
            </>
          }
          answers={ex.answers}
          locked={locked}
          onDone={(r) => {
            if (r.correct) sayEs(a + r.expected + b)
            onDone({ ...r, expected: a + r.expected + b })
          }}
        />
      )
    }
    case 'listen':
      return <Listen ex={ex} locked={locked} onDone={onDone} />
    case 'order':
      return <Order ex={ex} locked={locked} onDone={onDone} />
    case 'speak':
      return <Speak ex={ex} locked={locked} onDone={onDone} />
    case 'match':
      return <Match ex={ex} locked={locked} onDone={onDone} />
  }
}

function Choice({ ex, locked, onDone }: { ex: Extract<Exercise, { type: 'choice' }> } & Omit<BodyProps, 'ex'>) {
  const options = useMemo(() => shuffle(ex.options.map((o, i) => ({ o, i }))), [ex])
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => {
    if (ex.audio) sayEs(ex.audio)
  }, [ex])
  return (
    <>
      <p className="prompt">
        <Rich text={ex.prompt} /> {ex.audio && <Play text={ex.audio} />}
      </p>
      <div className="options">
        {options.map(({ o, i }) => (
          <button
            key={i}
            disabled={locked}
            className={`option ${locked && i === ex.answer ? 'right' : ''} ${locked && picked === i && i !== ex.answer ? 'wrong' : ''}`}
            onClick={() => {
              setPicked(i)
              onDone({ correct: i === ex.answer, given: o, expected: ex.options[ex.answer] })
            }}
          >
            {o}
          </button>
        ))}
      </div>
    </>
  )
}

function Typed({ prompt, answers, hint, locked, onDone }: {
  prompt: React.ReactNode
  answers: string[]
  hint?: string
  locked: boolean
  onDone: BodyProps['onDone']
}) {
  const [value, setValue] = useState('')
  const submit = () => {
    if (locked) return
    const { verdict, expected } = check(value, answers)
    onDone({ correct: passes(verdict), verdict, given: value, expected })
  }
  return (
    <>
      {prompt}
      {hint && <p className="note">Tipp: {hint}</p>}
      <SpanishInput value={value} onChange={setValue} onEnter={submit} disabled={locked} />
      {!locked && (
        <div className="row">
          <button className="secondary" onClick={() => onDone({ correct: false, given: '', expected: answers[0] })}>Weiß ich nicht</button>
          <button className="primary" disabled={!value.trim()} onClick={submit}>Prüfen</button>
        </div>
      )}
    </>
  )
}

function Listen({ ex, locked, onDone }: { ex: Extract<Exercise, { type: 'listen' }> } & Omit<BodyProps, 'ex'>) {
  useEffect(() => {
    sayEs(ex.es)
  }, [ex])
  return (
    <Typed
      prompt={
        <div className="row left">
          <button className="secondary" onClick={() => sayEs(ex.es)}>▶︎ Anhören</button>
          <button className="secondary" onClick={() => sayEs(ex.es, 1, { rate: 0.6 })}>▶︎ Langsam</button>
        </div>
      }
      answers={[ex.es]}
      locked={locked}
      onDone={(r) => onDone({ ...r, note: `(${ex.de})` })}
    />
  )
}

function Order({ ex, locked, onDone }: { ex: Extract<Exercise, { type: 'order' }> } & Omit<BodyProps, 'ex'>) {
  const tokens = useMemo(() => shuffle([...ex.es.split(' '), ...(ex.extra ?? [])].map((t, i) => ({ t, i }))), [ex])
  const [chosen, setChosen] = useState<number[]>([])
  const sentence = chosen.map((i) => tokens.find((x) => x.i === i)!.t).join(' ')
  const submit = () => {
    const { verdict } = check(sentence, [ex.es, ...(ex.alt ?? [])])
    const ok = verdict === 'correct'
    if (ok) sayEs(sentence)
    onDone({ correct: ok, given: sentence, expected: ex.es })
  }
  return (
    <>
      <p className="prompt">{ex.de}</p>
      <div className="order-line">
        {chosen.map((i) => (
          <button key={i} className="token chosen" disabled={locked} onClick={() => setChosen(chosen.filter((c) => c !== i))}>
            {tokens.find((x) => x.i === i)!.t}
          </button>
        ))}
        {!chosen.length && <span className="note">Wörter antippen …</span>}
      </div>
      <div className="order-pool">
        {tokens.map(({ t, i }) => (
          <button key={i} className="token" disabled={locked || chosen.includes(i)} onClick={() => setChosen([...chosen, i])}>
            {t}
          </button>
        ))}
      </div>
      {!locked && (
        <div className="row">
          <button className="secondary" disabled={!chosen.length} onClick={() => setChosen([])}>Zurücksetzen</button>
          <button className="primary" disabled={!chosen.length} onClick={submit}>Prüfen</button>
        </div>
      )}
    </>
  )
}

function Speak({ ex, locked, onDone }: { ex: Extract<Exercise, { type: 'speak' }> } & Omit<BodyProps, 'ex'>) {
  const { heard, error, listening, listen, cancel } = useRecognition(`uebung:${ex.id}`)
  const ok = heard ? matchWords(ex.es, heard) : []
  const score = ok.length ? ok.filter(Boolean).length / ok.length : 0
  useEffect(() => {
    sayEs(ex.es)
  }, [ex])
  useEffect(() => {
    if (!listening && heard && !locked && score >= 0.8) onDone({ correct: true, given: heard, expected: ex.es })
  }, [listening, heard, locked, score, ex, onDone])

  return (
    <>
      <p className="prompt es big">
        {heard ? ex.es.split(' ').map((w, k) => <span key={k} className={ok[k] ? 'hit' : 'miss'}>{w} </span>) : ex.es}
      </p>
      <p className="note">{ex.de}</p>
      {heard && !listening && score < 0.8 && <p className="note">Erkannt: „{heard}“ – noch einmal versuchen?</p>}
      {error && <p className="error">{error}</p>}
      {!locked && (
        <div className="row wrap">
          <button className="secondary" onClick={() => sayEs(ex.es)}>▶︎ Anhören</button>
          {recognitionAvailable() &&
            (listening ? (
              <>
                <button className="primary" disabled>Ich höre zu …</button>
                <button className="secondary" onClick={cancel}>Abbrechen</button>
                <button className="secondary" onClick={() => listen()}>Neu starten</button>
              </>
            ) : (
              <button className="primary" onClick={() => listen()}>{heard ? '🎙 Nochmal sprechen' : '🎙 Sprechen'}</button>
            ))}
          <button className="link" onClick={() => onDone({ correct: null, given: '', expected: '' })}>Gerade nicht sprechen</button>
        </div>
      )}
    </>
  )
}

function Match({ ex, locked, onDone }: { ex: Extract<Exercise, { type: 'match' }> } & Omit<BodyProps, 'ex'>) {
  const left = useMemo(() => shuffle(ex.pairs.map((p, i) => ({ t: p[0], i }))), [ex])
  const right = useMemo(() => shuffle(ex.pairs.map((p, i) => ({ t: p[1], i }))), [ex])
  const [sel, setSel] = useState<number | null>(null)
  const [solved, setSolved] = useState<number[]>([])
  const [wrong, setWrong] = useState<number | null>(null)
  const [mistakes, setMistakes] = useState(0)

  const pickRight = (i: number) => {
    if (sel === null) return
    if (sel === i) {
      const next = [...solved, i]
      setSolved(next)
      setSel(null)
      if (next.length === ex.pairs.length) onDone({ correct: mistakes <= 1, given: `${mistakes} Fehler`, expected: '' })
    } else {
      setMistakes((m) => m + 1)
      setWrong(i)
      setTimeout(() => setWrong(null), 500)
    }
  }
  return (
    <div className="match">
      <div>
        {left.map(({ t, i }) => (
          <button
            key={i}
            disabled={locked || solved.includes(i)}
            className={`token ${sel === i ? 'selected' : ''} ${solved.includes(i) ? 'solved' : ''}`}
            onClick={() => { setSel(i); sayEs(t) }}
          >
            {t}
          </button>
        ))}
      </div>
      <div>
        {right.map(({ t, i }) => (
          <button
            key={i}
            disabled={locked || solved.includes(i)}
            className={`token ${solved.includes(i) ? 'solved' : ''} ${wrong === i ? 'wrong' : ''}`}
            onClick={() => pickRight(i)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  )
}
