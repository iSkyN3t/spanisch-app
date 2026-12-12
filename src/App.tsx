import { type ReactNode } from 'react'
import { FeedbackProvider, useFeedback } from './feedback'
import { navigate, useRoute } from './router'
import Voices from './screens/Voices'
import Speak from './screens/Speak'
import Settings from './screens/Settings'
import Info from './screens/Info'
import Today from './views/Today'
import Course from './views/Course'
import Review from './views/Review'
import LessonView from './views/Lesson'

const TABS = [
  { path: '/heute', label: 'Heute' },
  { path: '/kurs', label: 'Kurs' },
  { path: '/wiederholen', label: 'Wiederholen' },
  { path: '/einstellungen', label: 'Einstellungen' },
] as const

function Header({ screen }: { screen: string }) {
  const feedback = useFeedback()
  return (
    <header className="top">
      <span className="brand">Español</span>
      <button className="link" onClick={() => feedback({ screen })}>Feedback</button>
    </header>
  )
}

export default function App() {
  const path = useRoute()
  const lessonId = path.match(/^\/lektion\/(.+)$/)?.[1]

  let screen: ReactNode
  if (lessonId) screen = <LessonView id={lessonId} />
  else if (path === '/kurs') screen = <Course />
  else if (path === '/wiederholen') screen = <Review />
  else if (path === '/einstellungen') screen = <Settings />
  else if (path === '/test/stimmen') screen = <Voices goSettings={() => navigate('/einstellungen')} />
  else if (path === '/test/aussprache') screen = <Speak />
  else if (path === '/test/technik') screen = <Info />
  else screen = <Today />

  const tab = TABS.find((t) => path.startsWith(t.path)) ?? (path.startsWith('/test') ? TABS[3] : TABS[0])

  return (
    <FeedbackProvider screen={lessonId ? `Lektion ${lessonId}` : path}>
      {!lessonId && <Header screen={path} />}
      <main className={lessonId ? 'full' : ''}>{screen}</main>
      {!lessonId && (
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.path} className={t === tab ? 'active' : ''} onClick={() => navigate(t.path)}>
              {t.label}
            </button>
          ))}
        </nav>
      )}
    </FeedbackProvider>
  )
}
