// Phrasebook: translation for the whole desktop, and the language downloads it needs.
import { useEffect, useRef, useState } from 'react'
import { LANGUAGES, isLatin, languageName } from '../model'
import { type Target, detect, hasTranslator, translate } from '../translate'
import { type Win, closeWindow, openWindow } from '../wm'
import { Tabs } from './Courier'
import { Frame } from './Frame'
import { Languages, NO_TRANSLATOR } from './Translation'

interface Asked { text: string; to: Target; n: number }
export const openPhrasebook = (text = '', to: Target = 'en') => openWindow('phrasebook', JSON.stringify({ text, to, n: Date.now() }))
const asked = (arg: string): Asked => {
  try {
    const v = JSON.parse(arg) as Asked
    return typeof v.text === 'string' ? v : { text: '', to: 'en', n: 0 }
  } catch {
    return { text: '', to: 'en', n: 0 }
  }
}

export function Phrasebook({ win, active }: { win: Win; active: boolean }) {
  // A new request from the menu starts afresh.
  return <Book key={asked(win.arg).n} win={win} active={active} />
}

function Book({ win, active }: { win: Win; active: boolean }) {
  const first = asked(win.arg)
  const [tab, setTab] = useState<'translate' | 'languages'>('translate')
  const [text, setText] = useState(first.text)
  const [to, setTo] = useState<Target>(first.to)
  const [from, setFrom] = useState('')
  const [result, setResult] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const latest = useRef(0)

  const run = async (source: string, target: Target, value: string) => {
    if (!value.trim() || !source) return setNote(source ? '' : 'Choose the language to translate from.')
    const turn = ++latest.current
    setBusy(true)
    setNote('')
    try {
      const out = await translate(source, target, value, (share) => { if (turn === latest.current) setNote(`Downloading ${Math.round(share * 100)}%`) })
      if (turn !== latest.current) return
      setResult(out)
      setNote('')
    } catch {
      if (turn === latest.current) setNote('Could not translate this. Try another language, or press Translate again.')
    }
    if (turn === latest.current) setBusy(false)
  }
  useEffect(() => {
    if (!first.text || !hasTranslator()) return
    void detect(first.text).then((found) => {
      setFrom(found)
      void run(found, first.to, first.text)
    })
  }, [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result)
      setNote('Copied.')
    } catch {
      setNote('This browser did not allow copying.')
    }
  }
  const languages = Object.keys(LANGUAGES).filter((c) => c !== 'other').sort((a, b) => languageName(a).localeCompare(languageName(b)))
  return (
    <Frame win={win} title="Phrasebook" icon="phrasebook" active={active}>
      <form onSubmit={(e) => { e.preventDefault(); void run(from, to, text) }}>
        <Tabs tabs={{ translate: 'Translate', languages: 'Languages' }} value={tab} onChange={setTab} />
        <div className="page" role="tabpanel">
          {tab === 'languages' ? <>
            <p>Languages into English. Each is downloaded once and kept by the browser.</p>
            <Languages />
          </> : !hasTranslator() ? <p>{NO_TRANSLATOR}</p> : <>
            <label className="line"><span>From:</span>
              <select value={from} onChange={(e) => { setFrom(e.target.value); setResult('') }}>
                <option value="">Choose a language</option>
                {languages.map((c) => <option key={c} value={c}>{languageName(c)}</option>)}
              </select>
            </label>
            <label className="area"><span className="sr">Text</span>
              <textarea data-first value={text} lang={isLatin(text) ? undefined : from || undefined} onChange={(e) => { setText(e.target.value); setResult('') }} />
            </label>
            <label className="line"><span>To:</span>
              <select value={to} onChange={(e) => { setTo(e.target.value as Target); setResult('') }}>
                <option value="en">English</option>
                <option value="vi">Vietnamese</option>
              </select>
            </label>
            <label className="area"><span className="sr">Translation</span><textarea readOnly value={result} /></label>
            <p role="status">{note}</p>
          </>}
        </div>
        <div className="buttons">
          <button type="submit" className="button default" disabled={busy || tab !== 'translate' || !hasTranslator() || !text.trim()}>Translate</button>
          <button type="button" className="button" disabled={!result || tab !== 'translate'} onClick={() => void copy()}>Copy</button>
          <button type="button" className="button" onClick={() => closeWindow(win.key)}>Close</button>
        </div>
      </form>
    </Frame>
  )
}
