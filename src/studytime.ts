// Misst aktive Lernzeit (nur während Lektionen/Wiederholungen, App sichtbar, Interaktion in den letzten 2 Minuten).
import { useEffect } from 'react'
import { db, today } from './db'

const TICK = 10
let lastInteraction = Date.now()
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => (lastInteraction = Date.now()), { passive: true })

export function useStudyTimer() {
  useEffect(() => {
    lastInteraction = Date.now()
    const id = setInterval(async () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastInteraction > 120_000) return
      const day = today()
      const row = await db.activity.get(day)
      await db.activity.put({ day, seconds: (row?.seconds ?? 0) + TICK })
    }, TICK * 1000)
    return () => clearInterval(id)
  }, [])
}
