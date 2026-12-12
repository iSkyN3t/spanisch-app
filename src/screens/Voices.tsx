import { useEffect, useRef, useState } from 'react'
import { loadSpanishVoices, speak, stopSpeaking, type VoiceInfo } from '../tts'
import { useStored } from '../store'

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

export const RATES = { normal: 1, langsam: 0.7 }

export function useVoices() {
  const [voices, setVoices] = useState<VoiceInfo[]>([])
  const [uriA, setUriA] = useStored('tts.voiceA', '')
  const [uriB, setUriB] = useStored('tts.voiceB', '')
  useEffect(() => {
    loadSpanishVoices().then(setVoices)
  }, [])
  const byUri = (u: string) => voices.find((v) => v.voice.voiceURI === u)?.voice
  const fallback = voices.filter((v) => v.quality !== 'Spaßstimme')
  const voiceA = byUri(uriA) ?? fallback[0]?.voice
  const voiceB = byUri(uriB) ?? fallback.find((v) => v.voice !== voiceA)?.voice ?? voiceA
  return { voices, voiceA, voiceB, setUriA, setUriB }
}

export default function Voices() {
  const { voices, voiceA, voiceB, setUriA, setUriB } = useVoices()
  const [rate, setRate] = useStored<keyof typeof RATES>('tts.rate', 'normal')
  const [showNovelty, setShowNovelty] = useState(false)
  const [playing, setPlaying] = useState(false)
  const cancelled = useRef(false)
  const r = RATES[rate]

  const playDialog = async () => {
    stopSpeaking()
    cancelled.current = false
    setPlaying(true)
    for (const [who, line] of DIALOG) {
      if (cancelled.current) break
      await speak(line, who === 0 ? voiceA : voiceB, r)
      await new Promise((res) => setTimeout(res, 350))
    }
    setPlaying(false)
  }

  const listed = voices.filter((v) => showNovelty || v.quality !== 'Spaßstimme')
  const select = (value: string, onChange: (u: string) => void) => (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {listed.map((v) => (
        <option key={v.voice.voiceURI} value={v.voice.voiceURI}>
          {v.voice.name} – {v.voice.lang} – {v.quality}
        </option>
      ))}
    </select>
  )

  return (
    <div className="screen">
      <h1>Stimmen</h1>
      <p className="note">
        Für die beste Qualität in den iPhone-Einstellungen eine Premium-Stimme laden: <b>Bedienungshilfen → Gesprochene Inhalte → Stimmen → Spanisch → Spanien</b>, z. B. „Mónica (Premium)“ oder „Jorge (Erweitert)“. Danach die App neu öffnen.
      </p>

      <section className="card" data-fb="stimmen.liste">
        <h2>Gefundene Stimmen ({voices.length})</h2>
        {voices.length === 0 && <p>Keine spanischen Stimmen gefunden.</p>}
        <ul className="voice-list">
          {listed.map((v) => (
            <li key={v.voice.voiceURI}>
              <button className="link" onClick={() => { stopSpeaking(); speak('Hola, ¿qué tal? Encantada de conocerte.', v.voice, r) }}>▶︎</button>
              <span>
                <b>{v.voice.name}</b> · {v.voice.lang} · {v.quality}
                {v.voice.localService ? '' : ' · online'}
              </span>
            </li>
          ))}
        </ul>
        <label className="check">
          <input type="checkbox" checked={showNovelty} onChange={(e) => setShowNovelty(e.target.checked)} /> Spaßstimmen anzeigen
        </label>
      </section>

      <section className="card">
        <h2>Auswahl</h2>
        <label>Stimme 1 (Erzähler, Person A){select(voiceA?.voiceURI ?? '', setUriA)}</label>
        <label>Stimme 2 (Person B){select(voiceB?.voiceURI ?? '', setUriB)}</label>
        <div className="chips">
          {(Object.keys(RATES) as (keyof typeof RATES)[]).map((k) => (
            <button key={k} className={k === rate ? 'chip active' : 'chip'} onClick={() => setRate(k)}>
              {k === 'normal' ? 'Normales Tempo' : 'Langsam'}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Sätze</h2>
        <p className="note">Satz antippen = ganzer Satz. Einzelnes Wort antippen = nur dieses Wort.</p>
        {SENTENCES.map((s, i) => (
          <p key={i} className="sentence" data-fb={`stimmen.satz.${i + 1}`}>
            <button className="link" onClick={() => { stopSpeaking(); speak(s, voiceA, r) }}>▶︎</button>{' '}
            {s.split(' ').map((w, j) => (
              <span key={j} className="word" onClick={() => { stopSpeaking(); speak(w.replace(/[.,¿?¡!]/g, ''), voiceA, r) }}>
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
    </div>
  )
}
