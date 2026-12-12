// Antwortprüfung: Groß-/Kleinschreibung und Satzzeichen egal, Akzente zählen als „fast richtig“.

export type Verdict = 'correct' | 'accent' | 'typo' | 'article' | 'wrong'

const PUNCT = /[¿?¡!.,;:"“”„«»()…]/g

const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']

/** Zahl 0–100 als spanisches Wort (für den Vergleich „23“ = „veintitrés“). */
export function numberWord(n: number): string | null {
  if (n < 30) return UNITS[n]
  if (n === 100) return 'cien'
  if (n > 100) return null
  const t = TENS[Math.floor(n / 10)]
  return n % 10 ? `${t} y ${UNITS[n % 10]}` : t
}

export function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/[’`´]/g, "'")
    .replace(PUNCT, ' ')
    .replace(/\b\d{1,3}\b/g, (d) => numberWord(Number(d)) ?? d)
    .replace(/\s+/g, ' ')
    .trim()
}

export function stripAccents(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

const ARTICLE = /^(el|la|los|las|un|una|unos|unas) /

function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return 2
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return dp[a.length][b.length]
}

/** Prüft eine Eingabe gegen alle akzeptierten Antworten. */
export function check(input: string, answers: string[], opts: { requireArticle?: boolean } = {}): { verdict: Verdict; expected: string } {
  const i = norm(input)
  const expected = answers[0]
  if (!i) return { verdict: 'wrong', expected }
  let best: Verdict = 'wrong'
  let bestAnswer = expected
  const rank: Record<Verdict, number> = { correct: 0, accent: 1, typo: 2, article: 3, wrong: 4 }
  const consider = (v: Verdict, a: string) => {
    if (rank[v] < rank[best]) {
      best = v
      bestAnswer = a
    }
  }
  for (const a of answers) {
    const n = norm(a)
    if (i === n) consider('correct', a)
    else if (stripAccents(i) === stripAccents(n)) consider('accent', a)
    else if (n.length >= 7 && distance(stripAccents(i), stripAccents(n)) === 1) consider('typo', a)
    else if (opts.requireArticle && ARTICLE.test(n) && !ARTICLE.test(i)) {
      const bare = n.replace(ARTICLE, '')
      if (i === bare || stripAccents(i) === stripAccents(bare)) consider('article', a)
    }
  }
  return { verdict: best, expected: best === 'wrong' ? expected : bestAnswer }
}

export const VERDICT_TEXT: Record<Verdict, string> = {
  correct: 'Richtig.',
  accent: 'Fast richtig – achte auf die Akzente.',
  typo: 'Fast richtig – kleiner Tippfehler.',
  article: 'Fast richtig – der Artikel gehört dazu.',
  wrong: 'Leider falsch.',
}

/** Zählt als bestanden (für Übungen und Tests). Akzentfehler zählen als richtig, werden aber angezeigt. */
export const passes = (v: Verdict) => v !== 'wrong'
