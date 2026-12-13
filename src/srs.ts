// Wiederholungen nach FSRS (wie Anki). Pro Vokabel zwei Karten: ES→DE (verstehen) und DE→ES (selbst sagen).
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'
import { db, startOfDay, type CardRow, type Dir } from './db'

export { Rating }
export type { Grade }

const scheduler = fsrs({ request_retention: 0.9, maximum_interval: 365, enable_fuzz: true })

/** Legt nach einer abgeschlossenen Lektion die Karten an. Erste Wiederholung: am nächsten Tag. */
export async function addLessonCards(lessonId: string, vocabIds: string[]) {
  const tomorrow = startOfDay(new Date(Date.now() + 24 * 3600 * 1000))
  tomorrow.setHours(4)
  const rows: CardRow[] = []
  for (const vocabId of vocabIds) {
    for (const dir of ['es-de', 'de-es'] as Dir[]) {
      const key = `${vocabId}|${dir}`
      if (await db.cards.get(key)) continue
      const card = createEmptyCard(tomorrow)
      rows.push({ key, vocabId, dir, lessonId, due: card.due.getTime(), card, createdAt: Date.now() })
    }
  }
  await db.cards.bulkAdd(rows)
  return rows.length
}

/** Einstufungstest: Karten übersprungener Lektionen, Fälligkeit über 1–14 Tage verteilt (kein Berg am ersten Tag). */
export async function addPlacementCards(lessonId: string, vocabIds: string[]) {
  const rows: CardRow[] = []
  for (const vocabId of vocabIds) {
    for (const dir of ['es-de', 'de-es'] as Dir[]) {
      const key = `${vocabId}|${dir}`
      if (await db.cards.get(key)) continue
      // zufällig über 14 Tage verteilt; die Richtung DE→ES drei Tage nach ES→DE
      const day = 1 + Math.floor(Math.random() * 14) + (dir === 'de-es' ? 3 : 0)
      const due = startOfDay(new Date(Date.now() + day * 24 * 3600 * 1000))
      due.setHours(4)
      const card = createEmptyCard(due)
      rows.push({ key, vocabId, dir, lessonId, due: card.due.getTime(), card, createdAt: Date.now() })
    }
  }
  await db.cards.bulkAdd(rows)
  return rows.length
}

export async function dueCards(limit = 300) {
  return db.cards.where('due').belowOrEqual(Date.now()).limit(limit).sortBy('due')
}

export async function dueCount() {
  return db.cards.where('due').belowOrEqual(Date.now()).count()
}

export async function grade(row: CardRow, rating: Grade) {
  const now = new Date()
  const { card } = scheduler.next(reviveCard(row.card), now, rating)
  await db.cards.update(row.key, { card, due: card.due.getTime() })
  await db.reviews.add({ key: row.key, rating, at: now.getTime() })
  return card
}

/** Vorschau: wann käme die Karte je Bewertung wieder? */
export function preview(row: CardRow): Record<Grade, Date> {
  const r = scheduler.repeat(reviveCard(row.card), new Date())
  return { 1: r[1].card.due, 2: r[2].card.due, 3: r[3].card.due, 4: r[4].card.due } as Record<Grade, Date>
}

export function reviveCard(c: Card): Card {
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }
}

export function formatInterval(due: Date) {
  const min = Math.round((due.getTime() - Date.now()) / 60000)
  if (min < 60) return `${Math.max(1, min)} min`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} Std.`
  const d = Math.round(h / 24)
  if (d < 31) return `${d} ${d === 1 ? 'Tag' : 'Tage'}`
  const m = Math.round(d / 30)
  return `${m} Mon.`
}
