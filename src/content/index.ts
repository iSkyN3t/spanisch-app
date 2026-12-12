import type { Chapter, Lesson, VocabItem } from './types.ts'
// Alle Kapiteldateien werden automatisch eingebunden (src/content/<niveau>/kapNN.ts).
const modules = import.meta.glob<{ default: Chapter }>('./*/kap*.ts', { eager: true })
const LEVEL_ORDER = ['a1', 'a2', 'b1', 'b2']
export const CHAPTERS: Chapter[] = Object.entries(modules)
  .sort(([a], [b]) => LEVEL_ORDER.indexOf(a.split('/')[1]) - LEVEL_ORDER.indexOf(b.split('/')[1]) || a.localeCompare(b))
  .map(([, m]) => m.default)

export const ALL_LESSONS: { chapter: Chapter; lesson: Lesson }[] = CHAPTERS.flatMap((chapter) =>
  chapter.lessons.map((lesson) => ({ chapter, lesson })),
)

export const VOCAB: Map<string, VocabItem & { lessonId: string }> = new Map(
  ALL_LESSONS.flatMap(({ lesson }) =>
    lesson.steps.flatMap((s) => (s.type === 'vocab' ? s.items.map((v) => [v.id, { ...v, lessonId: lesson.id }] as const) : [])),
  ),
)

export function findLesson(id: string) {
  return ALL_LESSONS.find((x) => x.lesson.id === id)
}
