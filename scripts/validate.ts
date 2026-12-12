// Prüft alle Lerninhalte auf strukturelle Fehler. Aufruf: npm run validate
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Chapter, Exercise } from '../src/content/types.ts'

const root = join(import.meta.dirname, '..', 'src', 'content')
const errors: string[] = []
const warnings: string[] = []
const err = (m: string) => errors.push(m)
const warn = (m: string) => warnings.push(m)
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^(el|la|los|las|un|una) /, '').trim()

const chapters: Chapter[] = []
for (const level of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const f of readdirSync(join(root, level.name)).filter((f) => /^kap\d+\.ts$/.test(f)).sort()) {
    const mod = await import(pathToFileURL(join(root, level.name, f)).href)
    chapters.push(mod.default as Chapter)
  }
}

const vocabIds = new Map<string, string>()
const vocabEs = new Map<string, string>()
const lessonIds = new Set<string>()

function checkExercise(e: Exercise, where: string) {
  switch (e.type) {
    case 'choice':
      if (e.options.length < 2) err(`${where}: weniger als 2 Optionen`)
      if (e.answer < 0 || e.answer >= e.options.length) err(`${where}: answer außerhalb der Optionen`)
      if (new Set(e.options).size !== e.options.length) err(`${where}: doppelte Optionen`)
      break
    case 'translate':
      if (!e.answers.length || e.answers.some((a) => !a.trim())) err(`${where}: leere answers`)
      break
    case 'cloze':
      if (e.text.split('___').length !== 2) err(`${where}: text muss genau einmal ___ enthalten`)
      if (!e.answers.length) err(`${where}: leere answers`)
      break
    case 'order':
      if (e.es.split(' ').length < 2) err(`${where}: Satz zu kurz`)
      if ((e.extra?.length ?? 0) > 2) err(`${where}: mehr als 2 Ablenkwörter`)
      break
    case 'match':
      if (e.pairs.length < 3 || e.pairs.length > 6) err(`${where}: 3–6 Paare erwartet`)
      if (new Set(e.pairs.map((p) => p[0])).size !== e.pairs.length || new Set(e.pairs.map((p) => p[1])).size !== e.pairs.length) err(`${where}: doppelte Paar-Einträge`)
      break
  }
}

for (const ch of chapters) {
  if (!/^a1k\d\d$|^a2k\d\d$|^b1k\d\d$|^b2k\d\d$/.test(ch.id)) err(`Kapitel-ID ungültig: ${ch.id}`)
  if (!ch.lessons.some((l) => l.kind === 'chapter-test')) err(`${ch.id}: kein Kapiteltest`)
  for (const l of ch.lessons) {
    const w = `${l.id}`
    if (lessonIds.has(l.id)) err(`${w}: Lektions-ID doppelt`)
    lessonIds.add(l.id)
    if (!l.id.startsWith(ch.id + '-')) err(`${w}: Lektions-ID muss mit ${ch.id}- beginnen`)
    if (!l.steps.some((s) => s.type === 'test')) err(`${w}: kein Test-Schritt`)
    const exIds = new Set<string>()
    let nVocab = 0
    let nEx = 0
    l.steps.forEach((s, si) => {
      if (s.type === 'vocab') {
        for (const v of s.items) {
          nVocab++
          if (!v.id.startsWith(ch.id + '-')) err(`${w}: Vokabel-ID ${v.id} muss mit ${ch.id}- beginnen`)
          if (vocabIds.has(v.id)) err(`${w}: Vokabel-ID doppelt: ${v.id} (auch in ${vocabIds.get(v.id)})`)
          vocabIds.set(v.id, l.id)
          const k = norm(v.es)
          if (vocabEs.has(k)) warn(`${w}: „${v.es}“ wurde schon in ${vocabEs.get(k)} eingeführt`)
          else vocabEs.set(k, l.id)
          if (!v.example?.es || !v.example?.de) err(`${w}: Vokabel ${v.id} ohne Beispielsatz`)
        }
      }
      if (s.type === 'practice' || s.type === 'test') {
        for (const e of s.exercises) {
          nEx++
          const where = `${w} Schritt ${si + 1} Übung ${e.id}`
          if (exIds.has(e.id)) err(`${where}: Übungs-ID doppelt in Lektion`)
          exIds.add(e.id)
          checkExercise(e, where)
        }
      }
      if (s.type === 'dialog' && s.lines.length < 4) warn(`${w}: Dialog sehr kurz`)
    })
    console.log(`${l.id.padEnd(12)} ${String(nVocab).padStart(3)} Vokabeln  ${String(nEx).padStart(3)} Übungen  ~${l.minutes} min  ${l.title}`)
  }
}

console.log(`\n${chapters.length} Kapitel, ${lessonIds.size} Lektionen, ${vocabIds.size} Vokabeln`)
for (const w of warnings) console.log('WARNUNG', w)
for (const e of errors) console.log('FEHLER ', e)
process.exit(errors.length ? 1 : 0)
