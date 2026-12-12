// Diagnose-Protokoll: die letzten Ereignisse werden an jedes Feedback angehängt.
const KEY = 'diag.log'
const MAX = 80

type Entry = string

function read(): Entry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Entry[]
  } catch {
    return []
  }
}

export function log(event: string, detail?: unknown) {
  const time = new Date().toLocaleTimeString('de-DE')
  let d = ''
  if (detail !== undefined) {
    try {
      d = typeof detail === 'string' ? detail : JSON.stringify(detail)
    } catch {
      d = String(detail)
    }
  }
  const entries = [...read(), `${time} ${event}${d ? ' ' + d.slice(0, 300) : ''}`].slice(-MAX)
  localStorage.setItem(KEY, JSON.stringify(entries))
  console.debug('[diag]', event, detail ?? '')
}

export function recentLog(lines = 40): string {
  return read().slice(-lines).join('\n')
}

window.addEventListener('error', (e) => log('js-fehler', `${e.message} @ ${e.filename}:${e.lineno}`))
window.addEventListener('unhandledrejection', (e) => log('promise-fehler', String(e.reason)))
