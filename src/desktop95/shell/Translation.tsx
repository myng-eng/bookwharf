// Language downloads for the browser's built-in translator.
import { useEffect, useState } from 'react'
import { languageName } from '../model'
import { useStore } from '../store'
import { type Model, downloadModel, hasTranslator, isForeign, modelFor } from '../translate'

const STATUS: Record<Model, string> = {
  available: 'Ready', downloadable: 'Not downloaded', downloading: 'Downloading', unavailable: 'Not supported',
}
/** Offered even before the catalog holds a book in them. */
const USUAL = ['ja', 'zh-Hans', 'ko', 'fr', 'de']

export function useLanguages() {
  const { data } = useStore()
  return [...new Set([...USUAL, ...data.books.records.map((b) => b.language).filter(isForeign)])]
    .sort((a, b) => languageName(a).localeCompare(languageName(b)))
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
    <tr>
      <td>{languageName(code)}</td>
      <td role="status">{failed ? 'Failed' : share !== null ? `Downloading ${Math.round(share * 100)}%` : model && STATUS[model]}</td>
      <td>
        {share !== null
          ? <span className="bar" aria-hidden="true"><i style={{ width: `${share * 100}%` }} /></span>
          : model && model !== 'available' && model !== 'unavailable' && (
            <button type="button" className="button" onClick={() => void download()}>Download<span className="sr"> {languageName(code)}</span></button>
          )}
      </td>
    </tr>
  )
}

export const NO_TRANSLATOR = 'This browser has no built-in translation. Recent Chrome on a computer has it.'

export function Languages() {
  const codes = useLanguages()
  if (!hasTranslator()) return <p>{NO_TRANSLATOR}</p>
  return (
    <div className="listview">
      <table>
        <thead><tr><th>Language</th><th>Status</th><th><span className="sr">Download</span></th></tr></thead>
        <tbody>{codes.map((c) => <Language key={c} code={c} />)}</tbody>
      </table>
    </div>
  )
}
