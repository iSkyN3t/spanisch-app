// Sprachausgabe über die eingebauten Stimmen des Geräts (Web Speech API).

const NOVELTY = ['eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley', 'abuel', 'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'good news', 'jester', 'organ', 'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox', 'fred', 'junior', 'kathy', 'ralph']

export type VoiceInfo = { voice: SpeechSynthesisVoice; quality: 'Premium' | 'Erweitert' | 'Standard' | 'Spaßstimme'; spain: boolean }

export function classify(v: SpeechSynthesisVoice): VoiceInfo {
  const id = `${v.name} ${v.voiceURI}`.toLowerCase()
  let quality: VoiceInfo['quality'] = 'Standard'
  if (NOVELTY.some((n) => id.includes(n))) quality = 'Spaßstimme'
  else if (id.includes('premium')) quality = 'Premium'
  else if (id.includes('enhanced') || id.includes('erweitert')) quality = 'Erweitert'
  return { voice: v, quality, spain: v.lang.replace('_', '-').toLowerCase() === 'es-es' }
}

const RANK = { Premium: 0, Erweitert: 1, Standard: 2, 'Spaßstimme': 3 }

export function loadSpanishVoices(): Promise<VoiceInfo[]> {
  const pick = () =>
    speechSynthesis
      .getVoices()
      .filter((v) => v.lang.toLowerCase().startsWith('es'))
      .map(classify)
      .sort((a, b) => Number(b.spain) - Number(a.spain) || RANK[a.quality] - RANK[b.quality] || a.voice.name.localeCompare(b.voice.name))
  return new Promise((resolve) => {
    const now = pick()
    if (now.length) return resolve(now)
    const done = () => resolve(pick())
    speechSynthesis.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 2000)
  })
}

export function speak(text: string, voice: SpeechSynthesisVoice | undefined, rate = 1): Promise<void> {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? 'es-ES'
    u.rate = rate
    u.onend = () => resolve()
    u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
}

export function stopSpeaking() {
  speechSynthesis.cancel()
}
