import { useEffect, useState } from 'react'
import { Section } from '../layout'
import { languageName } from '../model'
import { usePref } from '../prefs'
import { useStore } from '../store'
import { type Model, downloadModel, hasTranslator, isForeign, modelFor } from '../translate'

const STATUS: Record<Model, string> = {
  available: 'Ready', downloadable: 'Not downloaded', downloading: 'Downloading', unavailable: 'Not supported',
}

function Language({ code }: { code: string }) {
  const [model, setModel] = useState<Model | null>(null)
  const [share, setShare] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => { void modelFor(code).then(setModel) }, [code])
  const download = async () => {
    setFailed(false)
    setShare(0)
    try {
      await downloadModel(code, setShare)
      setModel('available')
    } catch {
      setFailed(true)
    }
    setShare(null)
  }
  return (
    <li className="model">
      <div>
        <strong>{languageName(code)}</strong>
        <span className="quiet" role="status">
          {share !== null ? `Downloading ${Math.round(share * 100)}%` : model && STATUS[model]}
        </span>
        {failed && <span className="problem" role="alert">Download failed. Try again.</span>}
      </div>
      {model && model !== 'available' && model !== 'unavailable' && (
        <button type="button" className="button" disabled={share !== null} onClick={() => void download()}>
          Download<span className="sr"> {languageName(code)}</span>
        </button>
      )}
    </li>
  )
}

export function TranslationSettings() {
  const { data } = useStore()
  const [auto, setAuto] = usePref('autoTranslate', false)
  const languages = [...new Set(data.books.records.map((b) => b.language).filter(isForeign))]
    .sort((a, b) => languageName(a).localeCompare(languageName(b)))
  return (
    <Section name="Translation">
      {!hasTranslator() ? <p>Needs desktop Chrome</p> : (
        <>
          <label className="keep">
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
            <span>Auto-translate imports</span>
          </label>
          {languages.length > 0 && <ul>{languages.map((code) => <Language key={code} code={code} />)}</ul>}
        </>
      )}
    </Section>
  )
}
