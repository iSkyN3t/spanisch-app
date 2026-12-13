# Spanisch-Lern-App (PWA)

Private Lern-App für kastilisches Spanisch (A1 → B2), für zwei Lernende auf je eigenem iPhone. Seriös, lehrbuchartig, keine Gamification. Kommunikation mit dem Nutzer auf Deutsch.

## Wichtige Dokumente
- `docs/plan.md`: Entscheidungen und Phasenplan
- `docs/lehrplan.md`: Lehrplan A1–B2, A1 im Detail
- `docs/autoren-leitfaden.md`: **verbindliche Regeln für alle Lerninhalte**
- `src/content/types.ts`: Datenmodell der Inhalte

## Technik
- Vite + React + TypeScript, vite-plugin-pwa, Dexie (IndexedDB), ts-fsrs. Kein Backend, alle Daten bleiben auf dem Gerät.
- Hosting: GitHub Pages, Repo `iSkyN3t/spanisch-app` (öffentlich). Veröffentlichen mit `npm run deploy` über den Branch gh-pages. Dem gh-Token fehlt der Scope `workflow`, deshalb kein Actions-Deployment.
- Live: https://iskyn3t.github.io/spanisch-app/
- Node und gh liegen in `~/.local/bin` (ohne Admin-Rechte installiert).
- Git-Identität ist projektlokal gesetzt (noreply-Adresse), nicht global ändern.

## Inhalte
- Kapitel liegen in `src/content/<niveau>/kapNN.ts` und werden automatisch per `import.meta.glob` geladen.
- Neue Kapitel: nach Leitfaden schreiben, dann sprachlich unabhängig prüfen lassen (Lektorat), dann testen.

## Prüfen vor jedem Deploy
1. `npm run validate`: Inhalte strukturell prüfen (keine FEHLER oder WARNUNGEN)
2. `npx tsc --noEmit`
3. `npm run e2e`: spielt alle Lektionen in WebKit mit iPhone-Emulation durch. Screenshots landen in /tmp/spanisch-shots. Filter: `npm run e2e -- a1k03`

## Feedback-Kreislauf
Die Nutzer schicken Feedback per langem Drücken in der App. Es landet als GitHub-Issue mit dem Label `feedback`, mit Kontext und Diagnose-Protokoll.
„Arbeite das Feedback ab“ bedeutet:
1. `gh issue list --label feedback --state open` und jedes Issue lesen
2. umsetzen und prüfen (siehe oben)
3. committen mit `Closes #n`, pushen und `npm run deploy` ausführen
4. jedes Issue kurz kommentieren: was wurde geändert

## Stand (2026-12-13)
- Phase 1 (Technik-Test) ist abgeschlossen.
- Phase 2 ist live: Kurs, Lektionen, Übungen, FSRS-Wiederholung, Export.
- A1-Kapitel 0–5 live (29 Lektionen, 480 Vokabeln), alle lektoriert.
- Einstufungstest (`src/views/Placement.tsx`, Route `#/einstufung`): 6 Aufgaben pro Kapitel aus dem Kapiteltest, Abbruch unter 50 %, Vorauswahl ab 80 %; übersprungene Lektionen gelten als erledigt, ihre Wörter kommen über 14 Tage verteilt in die Wiederholung. Neue Kapitel werden automatisch einbezogen.
- Als Nächstes: A1-Kapitel 6–12.

## Vokabel-Zuständigkeiten (Dubletten vermeiden)
Bereits angelegt, in späteren Kapiteln nur verwenden: azul, verde, marrón, llevar, el perro, el gato (Kap. 3); vivir, con, sin, ¿dónde?, en casa, por aquí, Ordinalzahlen (Kap. 4); la comida/el desayuno/la cena/la merienda als Mahlzeiten, primero (Adverb), ¿adónde? (Kap. 5).
