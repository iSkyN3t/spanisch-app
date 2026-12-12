import { useState, type ReactNode } from 'react'
import { log } from './log'
import { FeedbackProvider, useFeedback } from './feedback'
import Voices from './screens/Voices'
import Speak from './screens/Speak'
import Settings from './screens/Settings'
import Info from './screens/Info'

const TABS = [
  { id: 'test', label: 'Test' },
  { id: 'stimmen', label: 'Stimmen' },
  { id: 'sprechen', label: 'Aussprache' },
  { id: 'einstellungen', label: 'Einstellungen' },
] as const
type TabId = (typeof TABS)[number]['id']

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
  const [tab, setTab] = useState<TabId>('test')
  const current = TABS.find((t) => t.id === tab)!
  const go = (t: TabId) => {
    log('ansicht', t)
    setTab(t)
    window.scrollTo(0, 0)
  }
  const screens: Record<TabId, ReactNode> = {
    test: <Info />,
    stimmen: <Voices goSettings={() => go('einstellungen')} />,
    sprechen: <Speak />,
    einstellungen: <Settings />,
  }
  return (
    <FeedbackProvider screen={current.label}>
      <Header screen={current.label} />
      <main>{screens[tab]}</main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'active' : ''} onClick={() => go(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </FeedbackProvider>
  )
}
