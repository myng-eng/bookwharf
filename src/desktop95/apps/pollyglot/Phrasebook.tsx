// Pollyglot: translation for the whole desktop, done by the parrot of the language, and the roost to adopt them from.
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../ui/icons'
import { LANGUAGES, isLatin, languageName } from '../../core/model'
import { PARROTS } from '../../ui/parrots'
import { remember, setSquawking, useSquawking, noteClosing } from '../../core/parrotry'
import { type Target, detect, hasTranslator, prepareDetector, translate } from '../../core/translate'
import { type Win, closeWindow, openWindow } from '../../shell/wm'
import { Tabs } from '../carriergull/Courier'
import { Frame } from '../../shell/Frame'
import { NoParrot, Parrot } from '../../ui/Parrot'
import { Select } from '../../ui/Select'
import { NO_TRANSLATOR, Roost } from './Translation'

type Tab = 'translate' | 'languages'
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

/** Who does the translating: the parrot of each side that is not English. Two work by way of English. */
const birdsFor = (from: string, to: Target) => (from ? [...new Set([from, to])].filter((c) => c in PARROTS) : [])

export function Phrasebook({ win, active }: { win: Win; active: boolean }) {
  // A new request from the menu starts afresh.
  return <Book key={asked(win.arg).n} win={win} active={active} />
}

function Book({ win, active }: { win: Win; active: boolean }) {
  const close = () => {
    closeWindow(win.key)
    noteClosing()
  }
  const first = asked(win.arg)
  const [tab, setTab] = useState<Tab>('translate')
  const [text, setText] = useState(first.text)
  const [to, setTo] = useState<Target>(first.to)
  const [from, setFrom] = useState('')
  const [result, setResult] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const latest = useRef(0)
  const onHover = useSquawking()
  const able = hasTranslator()

  const run = async (source: string, target: Target, value: string) => {
    if (!value.trim() || !source) return setNote(source ? '' : 'Choose a language first.')
    const turn = ++latest.current
    setBusy(true)
    setNote('')
    try {
      const out = await translate(source, target, value, (share) => { if (turn === latest.current) setNote(`Boarding ${Math.round(share * 100)}%`) })
      if (turn !== latest.current) return
      setResult(out)
      if (source !== target) remember(out, target)
      setNote('')
    } catch {
      if (turn === latest.current) setNote("Couldn't translate. Try again.")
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
      setNote("Couldn't copy.")
    }
  }
  const birds = birdsFor(from, to)
  const languages = Object.keys(LANGUAGES).filter((c) => c !== 'other').sort((a, b) => languageName(a).localeCompare(languageName(b)))
  return (
    <Frame win={win} title="Pollyglot" icon="phrasebook" active={active} onClose={close}>
      <form className="polly" onSubmit={(e) => { e.preventDefault(); void run(from, to, text) }}>
        <Tabs tabs={{ translate: <><Icon name="speech" size={16} />Translate</>, languages: <><Icon name="world" size={16} />Flock</> }} value={tab} onChange={setTab} />
        <div className="page" role="tabpanel">
          {tab === 'languages' ? <Roost /> : !hasTranslator() ? <p>{NO_TRANSLATOR}</p> : <>
            <label className="line"><span>From:</span>
              <Select value={from} onChange={(v) => { setFrom(v); setResult('') }} options={[['', 'Choose...'], ...languages.map((c) => [c, languageName(c)] as const)]} />
            </label>
            <label className="area"><span className="sr">Text</span>
              <textarea data-first value={text} lang={isLatin(text) ? undefined : from || undefined} onChange={(e) => { setText(e.target.value); setResult('') }} />
            </label>
            <div className="say">
              <figure>
                <div>{birds.length ? birds.map((c) => <Parrot key={c} code={c} size={birds.length > 1 ? 64 : 96} />) : <NoParrot size={96} />}</div>
                <figcaption>{birds.map((c) => PARROTS[c].name).join(' & ')}</figcaption>
              </figure>
              <div>
                <label className="line"><span>To:</span>
                  <Select value={to} onChange={(v) => { setTo(v as Target); setResult('') }} options={[['en', 'English'], ['vi', 'Vietnamese']]} />
                </label>
                <textarea className="bubble" aria-label="Translation" readOnly value={result} />
              </div>
            </div>
            <p role="status">{note}</p>
          </>}
        </div>
        <div className="buttons">
          <label className="check">
            <input type="checkbox" checked={onHover && able} disabled={!able} onChange={(e) => { setSquawking(e.target.checked); if (e.target.checked) prepareDetector() }} />
            Translate on hover
          </label>
          {tab === 'translate' && <>
            <button type="submit" className="button default" disabled={busy || !hasTranslator() || !text.trim()}>Translate</button>
            <button type="button" className="button" disabled={!result} onClick={() => void copy()}>Copy</button>
          </>}
          <button type="button" className="button" onClick={close}>Close</button>
        </div>
      </form>
    </Frame>
  )
}
