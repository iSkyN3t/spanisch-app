// Gemeinsame UI-Bausteine für Lektionen und Übungen.
import { Fragment, useRef, type ReactNode } from 'react'
import type { Block } from './content/types'
import { sayEs } from './tts'

/** Text mit **fett**. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : <Fragment key={i}>{p}</Fragment>))}
    </>
  )
}

export function Play({ text, who = 1, label }: { text: string; who?: 1 | 2; label?: string }) {
  return (
    <button className="play" aria-label="Vorlesen" onClick={(e) => { e.stopPropagation(); sayEs(text, who) }}>
      ▶︎{label ? ` ${label}` : ''}
    </button>
  )
}

export function Blocks({ blocks, fbPrefix }: { blocks: Block[]; fbPrefix: string }) {
  return (
    <>
      {blocks.map((b, i) => {
        const fb = `${fbPrefix}.b${i + 1}`
        switch (b.kind) {
          case 'p':
            return <p key={i} data-fb={fb}><Rich text={b.text} /></p>
          case 'tip':
            return <div key={i} className="box tip" data-fb={fb}><b>Merke:</b> <Rich text={b.text} /></div>
          case 'warn':
            return <div key={i} className="box warn" data-fb={fb}><b>Typischer Fehler:</b> <Rich text={b.text} /></div>
          case 'table':
            return (
              <div key={i} className="table-wrap" data-fb={fb}>
                {b.caption && <p className="caption"><Rich text={b.caption} /></p>}
                <table className="grid">
                  {b.head && (
                    <thead>
                      <tr>{b.head.map((h, j) => <th key={j}><Rich text={h} /></th>)}</tr>
                    </thead>
                  )}
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>{r.map((c, k) => <td key={k}><Rich text={c} /></td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          case 'examples':
            return (
              <ul key={i} className="examples" data-fb={fb}>
                {b.items.map((x, j) => (
                  <li key={j} onClick={() => sayEs(x.es)}>
                    <span className="es">{x.es}</span>
                    <span className="de">{x.de}</span>
                  </li>
                ))}
              </ul>
            )
          case 'sounds':
            return (
              <div key={i} className="sounds" data-fb={fb}>
                {b.items.map((x, j) => (
                  <button key={j} className="sound" onClick={() => sayEs(x.es, 1, { rate: 0.7 })}>
                    <span className="es">{x.es}</span>
                    <span className="hint">{x.hint}</span>
                  </button>
                ))}
              </div>
            )
        }
      })}
    </>
  )
}

const ACCENTS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡']

/** Eingabefeld für Spanisch mit Sonderzeichen-Leiste (deutsche Tastatur hat kein ñ/á direkt). */
export function SpanishInput({ value, onChange, onEnter, disabled, placeholder }: {
  value: string
  onChange: (v: string) => void
  onEnter: () => void
  disabled?: boolean
  placeholder?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  const insert = (ch: string) => {
    const el = ref.current
    if (!el) return
    const start = el.selectionStart ?? value.length
    const end = el.selectionEnd ?? value.length
    const next = value.slice(0, start) + ch + value.slice(end)
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + ch.length, start + ch.length)
    })
  }
  return (
    <div className="es-input">
      <input
        ref={ref}
        lang="es"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        value={value}
        disabled={disabled}
        placeholder={placeholder ?? 'Auf Spanisch …'}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onEnter()}
      />
      {!disabled && (
        <div className="accent-keys">
          {ACCENTS.map((a) => (
            <button key={a} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => insert(a)}>
              {a}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="progress">
      <div style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  )
}

export function Screen({ children }: { children: ReactNode }) {
  return <div className="screen">{children}</div>
}
