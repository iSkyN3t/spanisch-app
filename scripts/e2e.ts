// Ende-zu-Ende-Test in WebKit (Safari-Engine) mit iPhone-Emulation.
// Spielt jede Lektion komplett durch und beantwortet jede Übung mit der hinterlegten Lösung.
// So fällt auf, wenn eine Übung mit ihrer eigenen Lösung nicht lösbar ist oder die App abstürzt.
//
// Aufruf: npm run e2e            (alle Lektionen)
//         npm run e2e -- a1k01   (nur Lektionen, deren ID so beginnt)
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { webkit, devices } from 'playwright'
import type { Chapter, Exercise, Lesson } from '../src/content/types.ts'

const filter = process.argv[2] ?? ''
const SHOTS = '/tmp/spanisch-shots'
mkdirSync(SHOTS, { recursive: true })

// Inhalte laden
const root = join(import.meta.dirname, '..', 'src', 'content')
const lessons: Lesson[] = []
for (const level of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const f of readdirSync(join(root, level.name)).filter((f) => /^kap\d+\.ts$/.test(f)).sort()) {
    const ch = (await import(pathToFileURL(join(root, level.name, f)).href)).default as Chapter
    lessons.push(...ch.lessons)
  }
}

// Vorschau-Server starten
const server = spawn('npx', ['vite', 'preview', '--port', '4317', '--strictPort'], { cwd: join(import.meta.dirname, '..'), stdio: 'pipe' })
await new Promise<void>((resolve) => server.stdout.on('data', (d) => String(d).includes('4317') && resolve()))
const BASE = 'http://localhost:4317/spanisch-app/'

const browser = await webkit.launch()
const context = await browser.newContext({ ...devices['iPhone 15'], locale: 'de-DE' })
const page = await context.newPage()
const consoleErrors: string[] = []
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
page.on('pageerror', (e) => consoleErrors.push(String(e)))

const failures: string[] = []
let shotNo = 0
const shot = async (name: string) => page.screenshot({ path: `${SHOTS}/${String(++shotNo).padStart(2, '0')}-${name}.png`, fullPage: false })
const shotTypes = new Set<string>()

await page.goto(BASE + '#/heute')
await page.waitForSelector('text=Heute')
await shot('heute')
await page.goto(BASE + '#/kurs')
await page.waitForSelector('.chapter')
await shot('kurs')

async function clickByText(selector: string, text: string) {
  return page.evaluate(
    ([sel, t]) => {
      const el = [...document.querySelectorAll<HTMLButtonElement>(sel)].find((b) => b.textContent?.trim() === t && !b.disabled)
      el?.click()
      return !!el
    },
    [selector, text] as const,
  )
}

async function solve(ex: Exercise, where: string) {
  const typed = async (answer: string) => {
    await page.fill('.es-input input', answer)
    await page.click('button:has-text("Prüfen")')
  }
  switch (ex.type) {
    case 'choice':
      if (!(await clickByText('.options .option', ex.options[ex.answer]))) failures.push(`${where}: Option nicht gefunden`)
      break
    case 'translate':
    case 'cloze':
      await typed(ex.answers[0])
      break
    case 'listen':
      await typed(ex.es)
      break
    case 'order':
      for (const t of ex.es.split(' ')) if (!(await clickByText('.order-pool .token', t))) failures.push(`${where}: Wort „${t}“ nicht im Pool`)
      await page.click('button:has-text("Prüfen")')
      break
    case 'speak':
      await page.click('text=Gerade nicht sprechen')
      break
    case 'match':
      for (const [es, de] of ex.pairs) {
        await clickByText('.match > div:first-child .token', es)
        await clickByText('.match > div:last-child .token', de)
      }
      break
  }
  const fb = page.locator('.feedback')
  await fb.waitFor({ timeout: 3000 }).catch(() => failures.push(`${where}: keine Rückmeldung nach Antwort`))
  if (await page.locator('.feedback.bad').count()) {
    failures.push(`${where} (${ex.type}): eigene Lösung als FALSCH gewertet → ${(await fb.innerText()).replace(/\s+/g, ' ').slice(0, 160)}`)
  }
  if (!shotTypes.has(ex.type)) {
    shotTypes.add(ex.type)
    await shot(`uebung-${ex.type}`)
  }
  await page.click('.feedback button:has-text("Weiter")')
}

async function currentExerciseId() {
  const fb = await page.locator('.exercise').getAttribute('data-fb')
  return fb?.split('.').pop()
}

// Einstufungstest: zwei Kapitel richtig lösen, dann beenden und übernehmen
if (!filter || filter === 'einstufung') {
  const testEx = new Map<string, Exercise>()
  for (const l of lessons.filter((l) => l.kind === 'chapter-test'))
    for (const st of l.steps) if (st.type === 'test') for (const e of st.exercises) testEx.set(`${l.id.split('-')[0]}.${e.id}`, e)
  await page.goto(BASE + '#/heute')
  await page.waitForSelector('text=Schon Vorkenntnisse?').catch(() => failures.push('Einstufung: Hinweis auf der Startseite fehlt'))
  await page.click('button:has-text("Test machen")')
  await page.click('button:has-text("Test starten")')
  const seen = new Set<string>()
  for (let n = 0; n < 40; n++) {
    const fb = (await page.locator('.exercise').getAttribute('data-fb')) ?? ''
    const key = fb.replace(/^einstufung\./, '')
    const chapterId = key.split('.')[0]
    seen.add(chapterId)
    if (seen.size > 2) break
    const ex = testEx.get(key)
    if (!ex) { failures.push(`Einstufung: unbekannte Aufgabe ${fb}`); break }
    await solve(ex, `einstufung ${key}`)
  }
  await shot('einstufung-aufgabe')
  page.once('dialog', (d) => d.accept())
  await page.click('.lesson-head button:has-text("Ende")')
  await page.waitForSelector('h1:has-text("Ergebnis")')
  await shot('einstufung-ergebnis')
  const checked = await page.locator('.placement-row input:checked').count()
  if (checked !== 2) failures.push(`Einstufung: ${checked} statt 2 Kapitel vorausgewählt`)
  await page.click('button:has-text("überspringen")')
  await page.waitForSelector('h1:has-text("Übernommen")')
  console.log('✓ Einstufung: ' + (await page.locator('.screen p').first().innerText()))
}

for (const lesson of lessons.filter((l) => l.id.startsWith(filter))) {
  await page.goto(BASE + `#/lektion/${lesson.id}`)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.waitForSelector('.lesson')
  for (const [si, step] of lesson.steps.entries()) {
    const where = `${lesson.id} Schritt ${si + 1} (${step.type})`
    if (!shotTypes.has('step-' + step.type)) {
      shotTypes.add('step-' + step.type)
      await shot(`${lesson.id}-${step.type}`)
    }
    if (step.type === 'practice' || step.type === 'test') {
      if (step.type === 'test') await page.click('button:has-text("Test starten")')
      for (let n = 0; n < step.exercises.length; n++) {
        const id = await currentExerciseId()
        const ex = step.exercises.find((e) => e.id === id)
        if (!ex) {
          failures.push(`${where}: unbekannte Übung ${id}`)
          break
        }
        await solve(ex, `${lesson.id} ${ex.id}`)
      }
      if (step.type === 'practice') await page.click('button.wide:has-text("Weiter")')
      else {
        await page.waitForSelector('.score')
        const title = await page.locator('h1').innerText()
        if (title !== 'Bestanden') failures.push(`${lesson.id}: Test nicht bestanden (${await page.locator('.score').innerText()})`)
        if (lesson === lessons[0]) await shot(`${lesson.id}-ergebnis`)
      }
    } else {
      await page.click('button.wide:has-text("Weiter")')
    }
  }
  console.log(`✓ ${lesson.id} durchgespielt`)
}

// Wiederholung: zwei Tage vorspulen und einige Karten bewerten
await page.clock.install({ time: new Date(Date.now() + 2 * 86400000) })
await page.goto(BASE + '#/heute')
await page.reload()
await page.waitForSelector('text=Lernzeit')
await shot('heute-nach-lektionen')
await page.goto(BASE + '#/wiederholen')
for (let i = 0; i < 6; i++) {
  await page.waitForSelector('.flash, h1:has-text("Wiederholen")')
  if (await page.locator('text=Antwort zeigen').count()) {
    await page.click('text=Antwort zeigen')
  } else if (await page.locator('.es-input input').count()) {
    await page.click('text=Weiß ich nicht')
  } else break
  if (i < 2) await shot(`wiederholen-${i}`)
  await page.click('.rate >> nth=2')
}

console.log(`\n${failures.length} Probleme, ${consoleErrors.length} Konsolenfehler. Screenshots: ${SHOTS}`)
for (const f of failures) console.log('PROBLEM', f)
for (const e of [...new Set(consoleErrors)]) console.log('KONSOLE', e.slice(0, 300))
await browser.close()
server.kill()
process.exit(failures.length || consoleErrors.length ? 1 : 0)
