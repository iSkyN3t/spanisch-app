# Autoren-Leitfaden für Lerninhalte

Verbindliche Regeln für alle Kapitel. Das Datenmodell steht in `src/content/types.ts`. Bitte die Kommentare dort genau lesen.

## Zielgruppe & Ton
- Deutschsprachige Erwachsene, die nach Mallorca ziehen. Ziel: kastilisches Spanisch (Spanien), A1 → B2.
- Sachlich und klar wie ein gutes Lehrbuch: keine Emojis, keine Gamification, kein „Super gemacht!“.
- Erklärungen auf Deutsch, knapp und präzise. Vergleiche mit dem Deutschen, wo sie helfen.

## Sprache
- **Español de España**: *vosotros* immer mitführen. Spanischer Wortschatz: *móvil, ordenador, coche, zumo, vale, conducir*.
- Schauplätze in Spanien, gern Mallorca: Palma, Sóller, Inca, Manacor, Mercado de Santa Catalina, Ensaimada, Playa. Spanische Vornamen.
- **Korrektheit hat oberste Priorität.** Jeder spanische Satz muss grammatisch korrekt sein, natürlich klingen und Akzente, ñ sowie ¿ ¡ richtig setzen. Jeder deutsche Satz muss korrekt sein. Im Zweifel einen einfacheren Satz wählen.

## Didaktik
- **i+1-Prinzip:** In Beispielen, Dialogen und Übungen nur Wörter und Strukturen verwenden, die in dieser oder einer früheren Lektion eingeführt wurden. Ausnahmen: Eigennamen, offensichtliche Internationalismen (*taxi, hotel, café*) und Wörter, die in der Übung selbst übersetzt werden.
- Wortschatz, der in einem früheren Kapitel eingeführt wurde, **nicht erneut** als Vokabel anlegen, sondern nur verwenden.
- Fortschreitende Schwierigkeit innerhalb einer Übungsrunde: erst Wiedererkennen (*match, choice*), dann Produzieren (*cloze, order, translate*), dazwischen Hören (*listen*) und Sprechen (*speak*).

## Aufbau einer Lektion (`kind: 'lesson'`, 45–60 min)
Die Schritte kommen in dieser Reihenfolge:
1. `intro`: Worum geht es, in welcher Alltagssituation braucht man das? 1–3 Absätze.
2. `vocab`: 15–25 Einträge. Nomen **immer mit Artikel**. Jeder Eintrag hat einen Beispielsatz.
3. `grammar` und/oder `pronunciation`: Erklärung mit Tabelle(n), Beispielen, mindestens einem `tip` und einem `warn` (typischer Fehler Deutschsprachiger).
4. `dialog`: 8–14 Zeilen, natürlich, mit dem Wortschatz der Lektion. `voice` 1 und 2 abwechselnd nach Person.
5. `practice`: 15–25 Übungen, gemischte Typen, darunter 2–3× `listen` und 2–3× `speak`. IDs: `p1`, `p2` …
6. `test`: 10–12 Übungen, überwiegend Produktion, kein neuer Stoff. IDs: `t1`, `t2` …

## Kapiteltest (`kind: 'chapter-test'`, ca. 20–25 min)
Schritte: `intro` (was geprüft wird) + `test` mit 20–25 Übungen über alle Lektionen des Kapitels, `passPercent: 80`. IDs: `t1` … Kein neuer Stoff.

## Regeln für Übungen
- **translate:** Der deutsche Prompt gibt die Anredeform an, wenn sie mehrdeutig ist: „(du)“, „(Sie)“, „(ihr)“. `answers` enthält **alle** vernünftigen Varianten, z. B. mit und ohne Subjektpronomen. Satzzeichen und Groß-/Kleinschreibung sind egal, Akzente zählen (fehlende Akzente gelten als „fast richtig“). Antworten ohne Schlusspunkt schreiben.
- **cloze:** Genau eine Lücke `___`, eindeutig lösbar. Bei Verben den Infinitiv als `hint`, z. B. „(ser)“.
- **choice:** 3–4 Optionen, Ablenker zielen auf typische Fehler. Spanischer Prompt → `audio` setzen.
- **order:** 3–8 Wörter. Satzzeichen hängen am Wort (`¿Cómo`, `llamas?`). Höchstens 2 Ablenkwörter. Sind andere Wortfolgen ebenfalls korrekt, gehören sie in `alt`.
- **match:** 4–6 Paare, keine doppelten Einträge.
- **listen / speak:** Kurze, gut verständliche Sätze (3–8 Wörter). Bei `speak` keine Ziffern, Zahlen immer als Wort ausschreiben.
- `explain` bei allen Übungen, bei denen eine Regel dahintersteckt. Ein Satz, der die Regel nennt.

## Vokabeln mit zwei Formen
- Adjektive/Nationalitäten: `es: 'alemán / alemana'`, `alt: ['alemán', 'alemana']`.
- Personen mit männlicher/weiblicher Form: `es: 'el profesor / la profesora'`, `alt: ['el profesor', 'la profesora']`.
- Feste Wendungen sind als Vokabel erlaubt: `'buenos días'`, `'¿Qué tal?'`.

## Technik
- Datei: `src/content/<niveau>/kapNN.ts` mit
  ```ts
  import type { Chapter } from '../types.ts'
  const kap: Chapter = { … }
  export default kap
  ```
- IDs: Kapitel `a1k01`, Lektionen `a1k01-l1` … und `a1k01-test`, Vokabeln `a1k01-<slug>` (slug ASCII, Kleinbuchstaben, Bindestriche).
- Prüfen mit `npm run validate`. Es dürfen keine FEHLER bleiben. WARNUNGEN zu doppelten Vokabeln müssen behoben werden.
