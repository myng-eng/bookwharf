/** Chrome's built-in, on-device translator. Other browsers may not have it. */
export type Model = 'available' | 'downloadable' | 'downloading' | 'unavailable'
interface Translator {
  availability(o: Pair): Promise<Model>
  create(o: Pair & { monitor?: (m: EventTarget) => void }): Promise<{ translate(text: string): Promise<string> }>
}
interface Pair { sourceLanguage: string; targetLanguage: string }
export type Target = 'en' | 'vi'
const api = () => (globalThis as { Translator?: Translator }).Translator
const pair = (language: string, to: Target = 'en'): Pair => ({ sourceLanguage: language === 'zh-Hans' ? 'zh' : language, targetLanguage: to })

export const hasTranslator = () => !!api()
/** A language that could be translated into English. */
export const isForeign = (language: string) => !['', 'en', 'other'].includes(language)
/** What a language's parrot carries: into English, and for Vietnamese the way back, which is a target too. */
const pairs = (language: string) => (language === 'vi' ? [pair(language), pair('en', 'vi')] : [pair(language)])
/** Furthest from ready first. */
const WORST: Model[] = ['unavailable', 'downloading', 'downloadable', 'available']
export async function modelFor(language: string): Promise<Model> {
  try {
    const models = await Promise.all(pairs(language).map((p) => api()!.availability(p)))
    return WORST.find((m) => models.includes(m)) ?? 'unavailable'
  } catch {
    return 'unavailable'
  }
}

/** Call straight from a click: Chrome needs one to download a language model. */
export async function downloadModel(language: string, onProgress: (share: number) => void) {
  const all = pairs(language)
  const shares = all.map(() => 0)
  // All are started before the first wait, while the click still counts.
  await Promise.all(all.map((p, i) => api()!.create({
    ...p,
    monitor: (m) => m.addEventListener('downloadprogress', (e) => {
      shares[i] = (e as ProgressEvent).loaded
      onProgress(shares.reduce((a, b) => a + b) / shares.length)
    }),
  })))
}

/** Whether a language can be put into English now. Unlike modelFor, the way back is not asked for. */
export async function readiness(language: string): Promise<Model> {
  try {
    return await api()!.availability(pair(language))
  } catch {
    return 'unavailable'
  }
}

type Monitor = (share: number) => void
/** One session each, kept for the visit. Keyed by the browser object, so that a stand-in starts afresh. */
const sessions = new WeakMap<object, Map<string, Promise<unknown>>>()
function session<T>(owner: object, key: string, create: () => Promise<T>): Promise<T> {
  const kept = sessions.get(owner) ?? new Map<string, Promise<unknown>>()
  sessions.set(owner, kept)
  let made = kept.get(key) as Promise<T> | undefined
  if (!made) {
    kept.set(key, made = create())
    made.catch(() => kept.delete(key))
  }
  return made
}

async function through(from: string, to: Target, text: string, onProgress: Monitor) {
  const translator = await session(api()!, `${from}>${to}`, () => api()!.create({
    ...pair(from, to),
    monitor: (m) => m.addEventListener('downloadprogress', (e) => onProgress((e as ProgressEvent).loaded)),
  }))
  return (await translator.translate(text)).trim()
}

/** Needs a click unless the model is already downloaded. */
export async function translate(from: string, to: Target, text: string, onProgress: Monitor = () => {}): Promise<string> {
  if (from === to) return text
  // A pair the browser cannot do directly goes by way of English.
  if (to !== 'en' && from !== 'en' && (await api()!.availability(pair(from, to)).catch(() => 'unavailable')) === 'unavailable') {
    return through('en', to, await through(from, 'en', text, onProgress), onProgress)
  }
  return through(from, to, text, onProgress)
}

interface Detector {
  availability(): Promise<Model>
  create(): Promise<{ detect(text: string): Promise<{ detectedLanguage: string; confidence?: number }[]> }>
}
const languageDetector = () => (globalThis as { LanguageDetector?: Detector }).LanguageDetector
const detecting = (detector: Detector) => session(detector, '', () => detector.create())

/** Call straight from a click: Chrome needs one to download the detector. */
export function prepareDetector() {
  const detector = languageDetector()
  if (detector) void detecting(detector).catch(() => {})
}

/** Whether the text is mostly in the script that gave it away, not a few words quoted inside another language. */
export function mostly(language: string, text: string) {
  // Vietnamese is told by the word, as many of its letters are plain Latin ones.
  if (language === 'vi') {
    const words = text.match(/[\p{L}\p{M}]+/gu) ?? []
    return words.filter((w) => /\p{M}|[đĐ]/u.test(w.normalize('NFD'))).length * 2 >= words.length
  }
  const letters = text.match(/\p{L}/gu) ?? []
  return (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー]/gu) ?? []).length * 2 >= letters.length
}

const byScript = (text: string) =>
  /[\u3040-\u30ff]/.test(text) ? 'ja'
  : /\p{Script=Hangul}/u.test(text) ? 'ko'
  : /\p{Script=Han}/u.test(text) ? 'zh-Hans'
  : /[ăđơưĂĐƠƯ\u1ea0-\u1ef9]/.test(text) ? 'vi' : ''

/** The language of a text: told by its script where that is enough, else asked of the browser. Empty if unsure.
    With `sure`, for translating unasked, a doubtful answer counts as none. */
export async function detect(text: string, sure = false): Promise<string> {
  const script = byScript(text)
  if (script) return !sure || mostly(script, text) ? script : ''
  const detector = languageDetector()
  try {
    if (!detector || (await detector.availability()) !== 'available') return ''
    const [best] = await (await detecting(detector)).detect(text)
    // A guess from a few words is often wrong.
    return best && (!sure || (best.confidence ?? 1) > 0.6) ? best.detectedLanguage : ''
  } catch {
    return ''
  }
}
