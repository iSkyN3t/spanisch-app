import { useRef, useState } from 'react'
import { speak, stopSpeaking, useSpeed, useVoices } from '../tts'

const SENTENCES = [
  'Hola, me llamo Marta. Soy de Madrid, pero vivo en Palma.',
  '¿Dónde está la parada del autobús, por favor?',
  'Quería un café con leche y una tostada con tomate.',
  'Los sábados por la mañana voy al mercado. Compro fruta, verdura y pescado fresco. Después tomo un café en una terraza y leo el periódico.',
]

const DIALOG: [0 | 1, string][] = [
  [0, 'Buenos días. ¿Qué le pongo?'],
  [1, 'Buenos días. Un café con leche, por favor.'],
  [0, '¿Algo más?'],
  [1, 'Sí, una ensaimada. ¿Cuánto es?'],
  [0, 'Son tres euros con cincuenta.'],
  [1, 'Aquí tiene. Gracias.'],
  [0, 'A usted. ¡Que tenga un buen día!'],
]

export default function Voices({ goSettings }: { goSettings: () => void }) {
  const { voices, voiceA, voiceB, pitchB } = useVoices()
  const [speed] = useSpeed()
  const [showNovelty, setShowNovelty] = useState(false)
  const [playing, setPlaying] = useState(false)
  const cancelled = useRef(false)

  const playDialog = async () => {
    stopSpeaking()
    cancelled.current = false
    setPlaying(true)
    for (const [who, line] of DIALOG) {
      if (cancelled.current) break
      await speak(line, who === 0 ? voiceA : voiceB, { pitch: who === 0 ? 1 : pitchB })
      await new Promise((res) => setTimeout(res, 350))
    }
    setPlaying(false)
  }

  const listed = voices.filter((v) => showNovelty || v.quality !== 'Spaßstimme')

  return (
    <div className="screen">
      <h1>Stimmen</h1>
      <section className="card">
        <p className="settings-line">
          Stimme 1: <b>{voiceA?.name ?? '–'}</b> · Stimme 2: <b>{voiceB?.name ?? '–'}</b>
          {voiceB === voiceA && ' (tiefer)'} · Tempo: <b>{Math.round(speed * 100)} %</b>
        </p>
        <button className="secondary" onClick={goSettings}>Stimmen & Tempo einstellen</button>
      </section>

      <section className="card">
        <h2>Sätze</h2>
        <p className="note">▶︎ = ganzer Satz. Einzelnes Wort antippen = nur dieses Wort.</p>
        {SENTENCES.map((s, i) => (
          <p key={i} className="sentence" data-fb={`stimmen.satz.${i + 1}`}>
            <button className="link" onClick={() => { stopSpeaking(); speak(s, voiceA) }}>▶︎</button>{' '}
            {s.split(' ').map((w, j) => (
              <span key={j} className="word" onClick={() => { stopSpeaking(); speak(w.replace(/[.,¿?¡!]/g, ''), voiceA) }}>
                {w}{' '}
              </span>
            ))}
          </p>
        ))}
      </section>

      <section className="card" data-fb="stimmen.dialog">
        <h2>Dialog in der Bar (zwei Stimmen)</h2>
        {DIALOG.map(([who, line], i) => (
          <p key={i} className={who === 0 ? 'line a' : 'line b'}>
            <b>{who === 0 ? 'Camarero' : 'Cliente'}:</b> {line}
          </p>
        ))}
        <div className="row">
          <button className="primary" disabled={playing} onClick={playDialog}>{playing ? 'Spielt …' : '▶︎ Dialog abspielen'}</button>
          <button className="secondary" onClick={() => { cancelled.current = true; stopSpeaking(); setPlaying(false) }}>Stopp</button>
        </div>
      </section>

      <section className="card" data-fb="stimmen.liste">
        <h2>Gefundene spanische Stimmen ({listed.length})</h2>
        {voices.length === 0 && <p>Keine spanischen Stimmen gefunden.</p>}
        <ul className="voice-list">
          {listed.map((v) => (
            <li key={v.voice.voiceURI}>
              <button className="link" onClick={() => { stopSpeaking(); speak('Hola, ¿qué tal? Encantada de conocerte.', v.voice) }}>▶︎</button>
              <span>
                <b>{v.voice.name}</b> · {v.voice.lang} · {v.quality}
              </span>
            </li>
          ))}
        </ul>
        <label className="check">
          <input type="checkbox" checked={showNovelty} onChange={(e) => setShowNovelty(e.target.checked)} /> Spaßstimmen anzeigen
        </label>
      </section>
    </div>
  )
}
