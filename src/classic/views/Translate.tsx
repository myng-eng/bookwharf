import { useEffect, useRef, useState } from 'react'
import { languageName } from '../model'
import { readPref } from '../prefs'
import { type Model, canTranslate, modelFor, toEnglish } from '../translate'

/**
 * Translating one import. With auto-translate on, it runs by itself when the model is ready.
 * `apply` gets the English of `texts`, and is the latest one even if the form changed meanwhile.
 */
export function useTranslate(language: string, texts: string[], apply: (english: string[]) => void, wanted: boolean, mayAuto = true) {
  const [state, setState] = useState<'' | 'busy' | 'failed'>('')
  const [model, setModel] = useState<{ language: string; is: Model } | null>(null)
  const latest = useRef(apply)
  latest.current = apply
  const offered = wanted && canTranslate(language)
  const auto = readPref('autoTranslate', false)
  // Read when the model answers, not watched: typing an alternative must not start a translation.
  const firstTime = useRef(mayAuto)
  firstTime.current = mayAuto
  const run = async () => {
    setState('busy')
    try {
      const english = await toEnglish(language, texts)
      latest.current(english)
      setState('')
    } catch {
      setState('failed')
    }
  }
  const start = useRef(run)
  start.current = run
  useEffect(() => {
    if (!offered) return
    let current = true
    void modelFor(language).then((is) => {
      if (!current) return
      setModel({ language, is })
      if (auto && firstTime.current && is === 'available') void start.current()
    })
    return () => { current = false }
  }, [offered, language, auto])
  return { offered, auto, state, model: model?.language === language ? model.is : null, run }
}

export function Translate({ language, offered, auto, state, model, run }: { language: string } & ReturnType<typeof useTranslate>) {
  if (!offered) return null
  if (model === 'unavailable') return <p className="hint">{languageName(language)} translation not supported</p>
  return (
    <div className="translate">
      <button type="button" className="button" disabled={state === 'busy'} onClick={() => void run()}>
        {state === 'busy' ? 'Translating…' : 'Translate to English'}
      </button>
      {auto && state === '' && (model === 'downloadable' || model === 'downloading') && (
        <p className="hint">First time: click to download {languageName(language)}</p>
      )}
      {state === 'failed' && <p className="problem" role="alert">Translation failed. Try again.</p>}
    </div>
  )
}
