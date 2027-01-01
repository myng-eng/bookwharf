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
async function through(from: string, to: Target, text: string, onProgress: Monitor) {
  const translator = await api()!.create({
    ...pair(from, to),
    monitor: (m) => m.addEventListener('downloadprogress', (e) => onProgress((e as ProgressEvent).loaded)),
  })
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
/** The language of a text: told by its script where that is enough, else asked of the browser. Empty if unsure. */
export async function detect(text: string): Promise<string> {
  if (/[\u3040-\u30ff]/.test(text)) return 'ja'
  if (/\p{Script=Hangul}/u.test(text)) return 'ko'
  if (/\p{Script=Han}/u.test(text)) return 'zh-Hans'
  if (/[ăđơưĂĐƠƯ\u1ea0-\u1ef9]/.test(text)) return 'vi'
  const detector = (globalThis as { LanguageDetector?: Detector }).LanguageDetector
  try {
    if (!detector || (await detector.availability()) !== 'available') return ''
    const [best] = await (await detector.create()).detect(text)
    // A guess from a few words is often wrong.
    return best && (best.confidence ?? 1) > 0.6 ? best.detectedLanguage : ''
  } catch {
    return ''
  }
}
