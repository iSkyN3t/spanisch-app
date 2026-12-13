// Feedback per langem Drücken (oder Button) → GitHub-Issue. Ohne Netz in Warteschlange.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { readStored } from './store'
import { log, recentLog } from './log'

export const REPO = 'iSkyN3t/spanisch-app'
const QUEUE_KEY = 'feedback.queue'
const LONG_PRESS_MS = 900
/** Auf Bedienelementen startet die Geste nicht (Tippen, Cursor verschieben, Akzent-Leiste). Feedback geht über den Text daneben. */
const NO_GESTURE = 'input, textarea, select, button, a, label, [contenteditable]'

export const CATEGORIES = ['Fehler im Inhalt', 'Zu schwer / zu leicht', 'Bug', 'Idee', 'Sonstiges'] as const

export type FeedbackContext = { screen: string; elementId?: string; elementText?: string }
type Draft = { category: string; text: string; ctx: FeedbackContext; sender: string; createdAt: string; build: string; log?: string }

function issueFrom(d: Draft) {
  const title = `[${d.category}] ${d.text.replace(/\s+/g, ' ').slice(0, 70) || '(ohne Text)'}`
  const body = [
    `**Von:** ${d.sender || 'unbekannt'}`,
    `**Kategorie:** ${d.category}`,
    '',
    d.text || '_(kein Text)_',
    '',
    '---',
    `**Bildschirm:** ${d.ctx.screen}`,
    d.ctx.elementId ? `**Element:** \`${d.ctx.elementId}\`` : '',
    d.ctx.elementText ? `**Inhalt:**\n> ${d.ctx.elementText.replace(/\n/g, '\n> ')}` : '',
    `**App-Version:** ${d.build}`,
    `**Zeitpunkt:** ${d.createdAt}`,
    `**Gerät:** ${navigator.userAgent}`,
    d.log ? `\n<details><summary>Diagnose-Protokoll</summary>\n\n\`\`\`\n${d.log}\n\`\`\`\n</details>` : '',
  ]
    .filter((l) => l !== '')
    .join('\n')
  return { title, body, labels: ['feedback'] }
}

async function postIssue(d: Draft, token: string) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify(issueFrom(d)),
  })
  if (!res.ok) throw new Error(`GitHub antwortet ${res.status}: ${(await res.text()).slice(0, 200)}`)
}

export function queueLength() {
  return readStored<Draft[]>(QUEUE_KEY, []).length
}

/** Sendet alle wartenden Feedbacks. Gibt die Anzahl gesendeter zurück. */
export async function flushQueue(): Promise<number> {
  const token = readStored('feedback.token', '')
  const queue = readStored<Draft[]>(QUEUE_KEY, [])
  if (!token || !queue.length || !navigator.onLine) return 0
  const rest: Draft[] = []
  let sent = 0
  for (const d of queue) {
    try {
      await postIssue(d, token)
      sent++
    } catch {
      rest.push(d)
    }
  }
  localStorage.setItem(QUEUE_KEY, JSON.stringify(rest))
  return sent
}

async function submit(d: Draft): Promise<'gesendet' | 'gespeichert'> {
  const token = readStored('feedback.token', '')
  if (token && navigator.onLine) {
    try {
      await postIssue(d, token)
      return 'gesendet'
    } catch (e) {
      log('feedback-sendefehler', String(e))
    }
  }
  const queue = readStored<Draft[]>(QUEUE_KEY, [])
  localStorage.setItem(QUEUE_KEY, JSON.stringify([...queue, d]))
  return 'gespeichert'
}

const Ctx = createContext<(ctx: FeedbackContext) => void>(() => {})
export const useFeedback = () => useContext(Ctx)

export function FeedbackProvider({ screen, children }: { screen: string; children: ReactNode }) {
  const [open, setOpen] = useState<FeedbackContext | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const suppressClick = useRef(false)

  // Globale Geste: langes Drücken auf ein Element mit data-fb
  useEffect(() => {
    const cancel = () => {
      clearTimeout(timer.current)
      start.current = null
    }
    const down = (e: PointerEvent) => {
      cancel()
      const target = e.target as HTMLElement
      if (!e.isPrimary || target.closest(NO_GESTURE)) return
      const el = target.closest<HTMLElement>('[data-fb]')
      if (!el) return
      start.current = { x: e.clientX, y: e.clientY }
      timer.current = window.setTimeout(() => {
        suppressClick.current = true
        navigator.vibrate?.(30)
        setOpen({ screen, elementId: el.dataset.fb, elementText: el.innerText.trim().slice(0, 400) })
      }, LONG_PRESS_MS)
    }
    const move = (e: PointerEvent) => {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel()
    }
    const click = (e: MouseEvent) => {
      if (suppressClick.current) {
        e.preventDefault()
        e.stopPropagation()
        suppressClick.current = false
      }
    }
    document.addEventListener('pointerdown', down)
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', cancel)
    document.addEventListener('pointercancel', cancel)
    document.addEventListener('click', click, true)
    window.addEventListener('scroll', cancel, true)
    document.addEventListener('selectionchange', cancel)
    document.addEventListener('focusin', cancel)
    return () => {
      window.removeEventListener('scroll', cancel, true)
      document.removeEventListener('selectionchange', cancel)
      document.removeEventListener('focusin', cancel)
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerup', cancel)
      document.removeEventListener('pointercancel', cancel)
      document.removeEventListener('click', click, true)
    }
  }, [screen])

  // Warteschlange senden, sobald wieder online
  useEffect(() => {
    flushQueue()
    const on = () => flushQueue()
    window.addEventListener('online', on)
    return () => window.removeEventListener('online', on)
  }, [])

  const openSheet = useCallback((ctx: FeedbackContext) => setOpen(ctx), [])

  return (
    <Ctx.Provider value={openSheet}>
      {children}
      {open && <FeedbackSheet ctx={open} onClose={() => setOpen(null)} />}
    </Ctx.Provider>
  )
}

function FeedbackSheet({ ctx, onClose }: { ctx: FeedbackContext; onClose: () => void }) {
  const [category, setCategory] = useState<string>(CATEGORIES[0])
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'busy' | string>('idle')

  const send = async () => {
    setState('busy')
    const result = await submit({
      category,
      text,
      ctx,
      sender: readStored('feedback.name', ''),
      createdAt: new Date().toLocaleString('de-DE'),
      build: __BUILD__,
      log: recentLog(),
    })
    setState(result === 'gesendet' ? 'Danke! Feedback wurde gesendet.' : 'Gespeichert. Wird gesendet, sobald Internet und Zugangsschlüssel vorhanden sind.')
    setTimeout(onClose, 1500)
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>Feedback</h2>
        {ctx.elementText && <blockquote className="fb-context">{ctx.elementText}</blockquote>}
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button key={c} className={c === category ? 'chip active' : 'chip'} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        <textarea autoFocus rows={4} placeholder="Was ist dir aufgefallen?" value={text} onChange={(e) => setText(e.target.value)} />
        {state !== 'idle' && state !== 'busy' ? (
          <p className="note">{state}</p>
        ) : (
          <div className="row">
            <button className="secondary" onClick={onClose}>Abbrechen</button>
            <button className="primary" disabled={state === 'busy'} onClick={send}>Senden</button>
          </div>
        )}
      </div>
    </div>
  )
}
