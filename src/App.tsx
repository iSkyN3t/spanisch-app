import { useState } from 'react'
import { FeedbackProvider, useFeedback } from './feedback'
import Voices from './screens/Voices'
import Speak from './screens/Speak'
import Settings from './screens/Settings'
import Info from './screens/Info'

const TABS = [
  { id: 'test', label: 'Test', el: <Info /> },
  { id: 'stimmen', label: 'Stimmen', el: <Voices /> },
  { id: 'sprechen', label: 'Aussprache', el: <Speak /> },
  { id: 'einstellungen', label: 'Einstellungen', el: <Settings /> },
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
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('test')
  const current = TABS.find((t) => t.id === tab)!
  return (
    <FeedbackProvider screen={current.label}>
      <Header screen={current.label} />
      <main>{current.el}</main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </FeedbackProvider>
  )
}
