/** Chrome's built-in, on-device translator. Other browsers may not have it. */
export type Model = 'available' | 'downloadable' | 'downloading' | 'unavailable'
interface Translator {
  availability(o: Pair): Promise<Model>
  create(o: Pair & { monitor?: (m: EventTarget) => void }): Promise<{ translate(text: string): Promise<string> }>
}
interface Pair { sourceLanguage: string; targetLanguage: string }
const api = () => (globalThis as { Translator?: Translator }).Translator
const pair = (language: string): Pair => ({ sourceLanguage: language === 'zh-Hans' ? 'zh' : language, targetLanguage: 'en' })

export const hasTranslator = () => !!api()
/** A language that could be translated into English. */
export const isForeign = (language: string) => !['', 'en', 'other'].includes(language)
export const canTranslate = (language: string) => hasTranslator() && isForeign(language)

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

/** Needs a click unless the model is already downloaded. Empty texts stay empty. */
export async function toEnglish(language: string, texts: string[]): Promise<string[]> {
  const translator = await api()!.create(pair(language))
  const out: string[] = []
  // One at a time, as Chrome runs them.
  for (const text of texts) out.push(text.trim() ? (await translator.translate(text)).trim() : '')
  return out
}
