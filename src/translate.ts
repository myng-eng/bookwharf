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
export async function modelFor(language: string): Promise<Model> {
  try {
    return await api()!.availability(pair(language))
  } catch {
    return 'unavailable'
  }
}

/** Call straight from a click: Chrome needs one to download a language model. */
export async function downloadModel(language: string, onProgress: (share: number) => void) {
  await api()!.create({
    ...pair(language),
    monitor: (m) => m.addEventListener('downloadprogress', (e) => onProgress((e as ProgressEvent).loaded)),
  })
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
  create(): Promise<{ detect(text: string): Promise<{ detectedLanguage: string }[]> }>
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
    return (await (await detector.create()).detect(text))[0]?.detectedLanguage ?? ''
  } catch {
    return ''
  }
}
