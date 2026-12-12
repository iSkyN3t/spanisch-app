declare const __BUILD__: string

interface SpeechRecognitionAlternativeLite { transcript: string; confidence: number }
interface SpeechRecognitionResultLite { isFinal: boolean; length: number; [i: number]: SpeechRecognitionAlternativeLite }
interface SpeechRecognitionEventLite extends Event {
  resultIndex: number
  results: { length: number; [i: number]: SpeechRecognitionResultLite }
}
interface SpeechRecognitionLite extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: SpeechRecognitionEventLite) => void) | null
  onerror: ((e: Event & { error: string }) => void) | null
  onend: (() => void) | null
}
interface Window {
  SpeechRecognition?: new () => SpeechRecognitionLite
  webkitSpeechRecognition?: new () => SpeechRecognitionLite
}
interface Navigator { standalone?: boolean }
