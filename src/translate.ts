/** Chrome's built-in, on-device translator. Other browsers may not have it. */
interface Translator {
  create(o: { sourceLanguage: string; targetLanguage: string }): Promise<{ translate(text: string): Promise<string> }>
}
const api = () => (globalThis as { Translator?: Translator }).Translator

export const canTranslate = (language: string) => !!api() && !['', 'en', 'other'].includes(language)

/** Call straight from a click: Chrome needs one to download a language model. Empty texts stay empty. */
export async function toEnglish(language: string, texts: string[]): Promise<string[]> {
  const translator = await api()!.create({
    sourceLanguage: language === 'zh-Hans' ? 'zh' : language, targetLanguage: 'en',
  })
  const out: string[] = []
  // One at a time, as Chrome runs them.
  for (const text of texts) out.push(text.trim() ? (await translator.translate(text)).trim() : '')
  return out
}

export const TRANSLATE_FAILED = 'Could not translate. Chrome may not support this language on this computer. Try again.'
