// Wiedergabe eigener Aufnahmen über Web Audio.
// Der AudioContext wird bei einem Tipp freigeschaltet. Danach darf iOS auch nach der
// Sprachausgabe abspielen (new Audio().play() wird dort ohne direkten Tipp blockiert).
import { log } from './log'

let ctx: AudioContext | null = null

export function unlockAudio() {
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') ctx.resume().catch((e) => log('audio-resume-fehler', String(e)))
}

export async function decode(blob: Blob): Promise<AudioBuffer> {
  unlockAudio()
  return ctx!.decodeAudioData(await blob.arrayBuffer())
}

export function playBuffer(buf: AudioBuffer): Promise<void> {
  unlockAudio()
  return new Promise((resolve) => {
    const src = ctx!.createBufferSource()
    src.buffer = buf
    src.connect(ctx!.destination)
    src.onended = () => resolve()
    src.start()
  })
}

export function pickMimeType(): string | undefined {
  for (const t of ['audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm']) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(t)) return t
  }
  return undefined
}
