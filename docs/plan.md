# Spanisch-Lern-App – Projektplan & Entscheidungen

Stand: 2026-12-12

## Ziel
Kastilisches Spanisch (Spanien) von null bis B2 für das Leben auf Mallorca.
Zwei Lernende, je eigenes iPhone, 1–2 h pro Tag.

## Entscheidungen
| Thema | Entscheidung |
|---|---|
| App-Form | PWA (Zum Home-Bildschirm), offline-fähig |
| Hosting | GitHub Pages, öffentliches Repository (0 €) |
| Daten | Nur lokal auf dem Gerät (IndexedDB), Export/Import als Datei |
| Profile | Keine. Jedes iPhone hat seinen eigenen Lernstand |
| Variante | Español de España (vosotros, spanischer Wortschatz, es-ES-Stimmen) |
| Katalanisch | Vorerst nicht |
| Didaktik | GER A1→B2, angelehnt an den Plan Curricular des Instituto Cervantes, Prüfungen im DELE-Format |
| Wiederholung | Spaced Repetition mit FSRS (ts-fsrs) |
| Vorlesen | Eingebaute iOS-Stimmen (Premium/Enhanced, es-ES). Fallback später: vorab erzeugte Audiodateien |
| Aussprache | Spracherkennung (webkitSpeechRecognition, es-ES), wenn sie in der PWA läuft. Sonst und zusätzlich: Nachsprechen mit Aufnahme |
| Einstufungstest | Optional, adaptiv, Auswertung pro Kapitel → Kapitel überspringen bzw. wiederholen |
| Feedback | Langes Drücken oder Feedback-Button → GitHub-Issue mit Kontext und Absendername. Ohne Netz in Warteschlange |
| Technik | Vite + React + TypeScript, vite-plugin-pwa, Dexie, ts-fsrs |

## Hinweise zum öffentlichen Repository
- Code, Inhalte und Feedback-Issues sind öffentlich einsehbar. In Feedback keine persönlichen Daten schreiben.
- Der GitHub-Token für Feedback ist ein fine-grained Token, der **nur Issues in diesem einen Repository** anlegen darf. Er wird einmalig in den App-Einstellungen eingegeben, liegt nur auf dem Gerät und niemals im Code.
- Beide iPhones können denselben Token nutzen. Der Absender wird über einen Namen in den App-Einstellungen gekennzeichnet.

## Phasen
| Phase | Inhalt |
|---|---|
| 0 | Lehrplan A1–B2 (Überblick) und A1 (Detail) abstimmen |
| 1 | Technik-Test auf dem iPhone: PWA-Installation, iOS-Stimmen, Spracherkennung, Feedback-Issue |
| 2 | Grundversion: Lektionsablauf, Vokabeltrainer, Tagesplan, Statistik, Export, Kapitel 0–2 |
| 3 | A1 komplett inkl. Kapiteltests, A1-Prüfung, Einstufungstest |
| 4 | A2 und Start „Leben auf Mallorca“ |
| 5 | B1, danach B2 |
