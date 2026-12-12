// Datensicherung: kompletter Lernstand als JSON-Datei (ohne Feedback-Schlüssel).
import { db } from './db'
import { reviveCard } from './srs'

const SKIP_KEYS = ['feedback.token', 'diag.log', 'feedback.queue']

export async function exportData() {
  const settings: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!
    if (!SKIP_KEYS.includes(k)) settings[k] = localStorage.getItem(k)!
  }
  return {
    app: 'spanisch-app',
    version: 1,
    exportedAt: new Date().toISOString(),
    cards: await db.cards.toArray(),
    lessons: await db.lessons.toArray(),
    reviews: await db.reviews.toArray(),
    activity: await db.activity.toArray(),
    settings,
  }
}

export async function saveExport() {
  const data = await exportData()
  const name = `spanisch-lernstand-${data.exportedAt.slice(0, 10)}.json`
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: name })
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

export async function importData(text: string) {
  const data = JSON.parse(text)
  if (data.app !== 'spanisch-app') throw new Error('Das ist keine Sicherung dieser App.')
  await db.transaction('rw', [db.cards, db.lessons, db.reviews, db.activity], async () => {
    await Promise.all([db.cards.clear(), db.lessons.clear(), db.reviews.clear(), db.activity.clear()])
    await db.cards.bulkAdd(data.cards.map((c: { card: Parameters<typeof reviveCard>[0] }) => ({ ...c, card: reviveCard(c.card) })))
    await db.lessons.bulkAdd(data.lessons)
    await db.reviews.bulkAdd(data.reviews)
    await db.activity.bulkAdd(data.activity)
  })
  for (const [k, v] of Object.entries(data.settings ?? {})) if (!SKIP_KEYS.includes(k)) localStorage.setItem(k, v as string)
  return { cards: data.cards.length, lessons: data.lessons.length }
}
