// Lokale Datenbank (IndexedDB über Dexie). Alles bleibt auf dem Gerät.
import Dexie, { type EntityTable } from 'dexie'
import type { Card } from 'ts-fsrs'

export type Dir = 'es-de' | 'de-es'

export interface CardRow {
  key: string // `${vocabId}|${dir}`
  vocabId: string
  dir: Dir
  lessonId: string
  due: number // ms, für den Index
  card: Card
  createdAt: number
}

export interface LessonRow {
  lessonId: string
  bestScore: number
  lastScore: number
  attempts: number
  completedAt: number
}

export interface ReviewRow {
  id?: number
  key: string
  rating: number
  at: number
}

export interface ActivityRow {
  day: string // YYYY-MM-DD
  seconds: number
}

class SpanischDB extends Dexie {
  cards!: EntityTable<CardRow, 'key'>
  lessons!: EntityTable<LessonRow, 'lessonId'>
  reviews!: EntityTable<ReviewRow, 'id'>
  activity!: EntityTable<ActivityRow, 'day'>
  constructor() {
    super('spanisch')
    this.version(1).stores({
      cards: 'key, due, vocabId, lessonId',
      lessons: 'lessonId',
      reviews: '++id, at, key',
      activity: 'day',
    })
  }
}

export const db = new SpanischDB()

export const today = (d = new Date()) => {
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}

export function startOfDay(d = new Date()) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}
