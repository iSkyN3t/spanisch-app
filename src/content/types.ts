// Datenmodell der Lerninhalte. Inhalte liegen getrennt vom Code in src/content/<niveau>/kapNN.ts.
//
// Textformatierung in allen deutschen Texten: **fett** ist erlaubt, sonst reiner Text.

export type Level = 'A1' | 'A2' | 'B1' | 'B2'

/** Erklärbausteine für Einführung, Grammatik und Aussprache. */
export type Block =
  | { kind: 'p'; text: string } // Absatz
  | { kind: 'table'; caption?: string; head?: string[]; rows: string[][] } // z. B. Konjugationstabelle
  | { kind: 'examples'; items: { es: string; de: string }[] } // Beispielsätze, werden vorgelesen
  | { kind: 'tip'; text: string } // „Merke“ / Vergleich mit dem Deutschen
  | { kind: 'warn'; text: string } // typischer Fehler deutscher Lernender
  | { kind: 'sounds'; items: { es: string; hint: string }[] } // Ausspracheliste: Wort + Lauthinweis, wird vorgelesen

export interface VocabItem {
  /** Global eindeutig, Schema: '<kapitel-id>-<slug>', z. B. 'a1k01-llamarse' */
  id: string
  /** Spanische Form. Nomen IMMER mit bestimmtem Artikel: 'el café', 'la mesa'. */
  es: string
  /** Deutsche Bedeutung, mehrere mit ' / ' getrennt */
  de: string
  /** Weitere akzeptierte spanische Antworten für die Abfrage DE → ES (z. B. andere Genusform) */
  alt?: string[]
  /** Kurzer Hinweis: unregelmäßig, nur Spanien, Plural, Femininum … */
  note?: string
  /** Beispielsatz, der nur bereits bekannte Wörter verwendet */
  example: { es: string; de: string }
}

export interface DialogLine {
  speaker: string // Name der Person, z. B. 'Laura'
  voice: 1 | 2 // welche Stimme vorliest
  es: string
  de: string
}

type ExBase = {
  /** Eindeutig innerhalb der Lektion, z. B. 'u1', 'u2' … */
  id: string
  /** Optionale eigene Arbeitsanweisung auf Deutsch (sonst Standardtext je Typ) */
  instruction?: string
  /** Kurze Erklärung, die nach der Antwort angezeigt wird (warum ist das richtig?) */
  explain?: string
}

export type Exercise = ExBase &
  (
    | {
        /** Auswahl. prompt kann deutsch oder spanisch sein. answer = Index in options. */
        type: 'choice'
        prompt: string
        /** Spanischer Text, der vorgelesen werden kann (z. B. wenn prompt spanisch ist) */
        audio?: string
        options: string[]
        answer: number
      }
    | {
        /** Deutsch → Spanisch eintippen. answers = alle akzeptierten Lösungen (ohne Satzzeichen-Varianten). */
        type: 'translate'
        prompt: string
        answers: string[]
        hint?: string
      }
    | {
        /** Lückentext. text enthält genau einmal '___'. answers = akzeptierte Wörter für die Lücke. */
        type: 'cloze'
        text: string
        answers: string[]
        /** z. B. Infinitiv in Klammern: '(ser)' */
        hint?: string
        /** Deutsche Übersetzung des ganzen Satzes */
        de: string
      }
    | {
        /** Satz aus Wörtern zusammensetzen. es = korrekter Satz, wird an Leerzeichen zerlegt. */
        type: 'order'
        es: string
        de: string
        /** Ablenkwörter, die nicht in den Satz gehören (optional, max. 2) */
        extra?: string[]
        /** Weitere korrekte Wortfolgen aus denselben Wörtern */
        alt?: string[]
      }
    | {
        /** Diktat: Satz wird vorgelesen und muss eingetippt werden. */
        type: 'listen'
        es: string
        de: string
      }
    | {
        /** Nachsprechen mit Spracherkennung. */
        type: 'speak'
        es: string
        de: string
      }
    | {
        /** Paare zuordnen (spanisch ↔ deutsch), 4–6 Paare. */
        type: 'match'
        pairs: [es: string, de: string][]
      }
  )

export type Step =
  | { type: 'intro'; title: string; blocks: Block[] }
  | { type: 'vocab'; title: string; items: VocabItem[] }
  | { type: 'grammar'; title: string; blocks: Block[] }
  | { type: 'pronunciation'; title: string; blocks: Block[] }
  | { type: 'dialog'; title: string; context?: string; lines: DialogLine[] }
  | { type: 'practice'; title: string; exercises: Exercise[] }
  /** Abschlusstest der Lektion bzw. Kapiteltest. Bestanden ab passPercent (Standard 80). */
  | { type: 'test'; title: string; passPercent?: number; exercises: Exercise[] }

export interface Lesson {
  /** Schema: '<kapitel-id>-l<n>', Kapiteltest: '<kapitel-id>-test' */
  id: string
  title: string
  /** „Nach dieser Lektion kannst du …“ */
  goal: string
  /** geschätzte Dauer in Minuten */
  minutes: number
  kind: 'lesson' | 'chapter-test'
  steps: Step[]
}

export interface Chapter {
  /** Schema: 'a1k00', 'a1k01' … */
  id: string
  level: Level
  number: number
  /** Spanischer Titel, z. B. '¡Hola! ¿Quién eres?' */
  title: string
  /** Deutscher Untertitel */
  titleDe: string
  /** Kommunikatives Ziel des Kapitels */
  goal: string
  lessons: Lesson[]
}
